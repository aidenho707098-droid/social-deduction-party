import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { socket, SERVER_URL, loadSession, clearSession } from '../socket'
import LobbyView from './LobbyView'
import HostControls from '../HostControls'
import GameMenu from '../games/GameMenu'
import HowToPlay from '../games/HowToPlay'
import { getGame } from '../games/registry'
import TournamentSetup from '../tournament/TournamentSetup'
import TournamentLineup from '../tournament/TournamentLineup'
import TournamentWheel from '../tournament/TournamentWheel'
import TournamentIntro from '../tournament/TournamentIntro'
import TournamentBetween from '../tournament/TournamentBetween'
import TournamentComplete from '../tournament/TournamentComplete'
import { useSoundDirector } from '../sound/useSoundDirector'
import { soundManager } from '../sound/soundManager'
import ChaosOverlay from '../chaos/ChaosOverlay'
import ChaosStatusBar from '../chaos/ChaosStatusBar'
import ChaosVignette from '../chaos/ChaosVignette'
import FirstTimeWalkthrough from '../walkthrough/FirstTimeWalkthrough'
import StepBadge from '../walkthrough/StepBadge'
import { walkthroughDeferred, walkthroughKeyForGame } from '../walkthrough/keyFor'
import { seenKeyForGame } from '../walkthrough/seen'
import PhaseSheet from '../theme/PhaseSheet'
import { useShowRoomTheme, useTheme } from '../theme/themeContext'
import { saveTheme } from '../theme/themes'
import { accentHex } from '../games/gamePalette'
import { catalogEntry } from '../games/catalog'

// Server-side AI calls give up after ~25 s worst case (12 s + one retry).
const AI_ACK_TIMEOUT_MS = 30_000
const SERVER_UNREACHABLE =
  "Couldn't reach the game server — check your connection and try again."

export default function Lobby() {
  const { code } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [room, setRoom] = useState(location.state?.room ?? null)
  const [myRole, setMyRole] = useState(null)
  const [error, setError] = useState('')
  const [kicked, setKicked] = useState(false)
  const [roomClosed, setRoomClosed] = useState(false)
  const [baseUrl, setBaseUrl] = useState(window.location.origin)
  const [connected, setConnected] = useState(socket.connected)

  // Our stable identity for this room, from the session the server handed
  // us when we created/joined. Survives refreshes via localStorage; this
  // is what the player list, host pointer, scores and roles are all keyed
  // to now — NOT socket.id, which changes on every reconnect.
  const [myPlayerId] = useState(() => {
    const s = loadSession()
    return s && s.code === code ? s.playerId : null
  })

  const redirectedRef = useRef(false)
  const lastRoundRef = useRef(null)

  // Host-only local UI state for picking + configuring a game. This never
  // touches the server until the host actually hits "Start Round" — until
  // then it's just navigation on the host's own screen, so everyone else
  // stays on their normal "waiting for host" lobby view.
  const [hostFlow, setHostFlow] = useState('idle') // 'idle' | 'menu' | 'configure'
  const [selectedGameId, setSelectedGameId] = useState(null)
  const [startError, setStartError] = useState('')

  // Any player can open the browse-only Game Catalogue from the lobby.
  const [showCatalogue, setShowCatalogue] = useState(false)

  const isHost = room?.hostId === myPlayerId

  // The host's visual style, for everyone in the room. A change arrives as
  // its own message and is kept out of `room`, so it can't disturb a round.
  const { theme } = useTheme()
  const showRoomTheme = useShowRoomTheme()
  const carriedRoom = location.state?.room // may be stale: it survives a reload
  useLayoutEffect(() => {
    if (room && room !== carriedRoom) showRoomTheme(room.theme)
  }, [room, carriedRoom, showRoomTheme])

  function setRoomTheme(id) {
    saveTheme('host', id)
    socket.emit('set_theme', { code, theme: id })
  }

  // Watches room / game / tournament state and fires the shared sound
  // effects on the moments that matter (start, reveals, wins, …).
  useSoundDirector(room, myRole, myPlayerId)

  useEffect(() => {
    // Deployed build: the server is on another domain and its LAN IP is
    // meaningless — keep baseUrl as window.location.origin (the real site).
    if (import.meta.env.VITE_SERVER_URL) return
    fetch(`${SERVER_URL}/lan-url`)
      .then((res) => res.json())
      .then((data) => {
        if (data.url) setBaseUrl(data.url)
      })
      .catch(() => {}) // keep the fallback if the server can't be reached yet
  }, [])

  // Reconnect flow. Every time our socket connects — first load, a page
  // refresh (fresh socket), or an automatic reconnect after a WiFi blip
  // (same socket, new id) — we replay our stored {playerId, token} to the
  // server to reclaim our seat. On the server side that cancels the
  // "remove this player" countdown and catches us back up on room + role.
  useEffect(() => {
    // Sounds are for events, never for state sync: from mount, and from
    // every disconnect, until the server has caught us up (resume ack +
    // the sound manager's short grace), nothing sounds. The state we start
    // from (location.state, or nothing on a reload) is stale, so the first
    // real room would otherwise "sound" every difference as news.
    soundManager.beginCatchUp('initial sync')
    const caughtUp = () => {
      soundManager.endCatchUp('initial sync')
      soundManager.endCatchUp('reconnect')
    }

    function goToJoin() {
      if (redirectedRef.current) return
      redirectedRef.current = true
      navigate(`/join/${code}`, { replace: true })
    }

    function attemptResume() {
      const s = loadSession()
      if (!s || s.code !== code || !s.playerId || !s.token) {
        // We have no proof we belong here — send them through Join.
        caughtUp()
        goToJoin()
        return
      }
      socket.emit(
        'resume_session',
        { code, playerId: s.playerId, token: s.token },
        (res) => {
          caughtUp()
          if (res?.error) {
            // Seat expired or token rejected — start over cleanly.
            clearSession()
            setError(res.error)
            goToJoin()
            return
          }
          setError('')
          setRoom(res.room)
          // We may have missed a whole round: treat the next update as new. Our
          // own role is always re-sent right after it.
          lastRoundRef.current = null
        }
      )
    }

    function handleRoomUpdate(nextRoom) {
      setRoom(nextRoom)
      if (nextRoom.status === 'in-game') {
        setHostFlow('idle')
        setSelectedGameId(null)
        setShowCatalogue(false)
      }
      // A fresh round's private "your_role" arrives as a separate message
      // right after this one — clear out last round's role now so there's
      // no chance of briefly rendering stale private data (a Fact or Fake
      // option id, a Black Magic curse) under the new round's screen
      // before the real one lands. Only when a round or one of these phases
      // STARTS: other updates (someone reconnecting) don't re-send roles.
      const g = nextRoom.game
      const last = lastRoundRef.current
      const roundChanged = g && (g.id !== last?.id || g.roundIndex !== last?.roundIndex)
      const phaseStarted = g && g.phase !== last?.phase && ['reveal', 'write', 'pick'].includes(g.phase)
      lastRoundRef.current = g ? { id: g.id, roundIndex: g.roundIndex, phase: g.phase } : null
      if (roundChanged || phaseStarted) {
        setMyRole(null)
      }
    }

    function handleYourRole(role) {
      setMyRole(role)
    }

    function handleThemeUpdate({ theme: id } = {}) {
      showRoomTheme(id)
    }

    function handleKicked() {
      // Host removed us. Drop our stored seat so we don't try to resume it,
      // and show the "removed" screen (with a way back to Home / to rejoin).
      clearSession()
      redirectedRef.current = true
      setKicked(true)
    }

    function handleRoomClosed() {
      // The server swept this room as abandoned (empty too long, or idle
      // for hours). The room and its state are gone — clear our seat and
      // show a dead-end screen rather than a frozen lobby.
      clearSession()
      redirectedRef.current = true
      setRoomClosed(true)
    }

    function handleConnect() {
      setConnected(true)
      attemptResume()
    }

    function handleDisconnect() {
      setConnected(false)
      soundManager.beginCatchUp('reconnect')
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('room_update', handleRoomUpdate)
    socket.on('your_role', handleYourRole)
    socket.on('theme_update', handleThemeUpdate)
    socket.on('kicked', handleKicked)
    socket.on('room_closed', handleRoomClosed)

    // If the socket is already up (we just came from Host/Join), the
    // 'connect' event won't fire again — kick off the resume now.
    if (socket.connected) {
      setConnected(true)
      attemptResume()
    }

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('room_update', handleRoomUpdate)
      socket.off('your_role', handleYourRole)
      socket.off('theme_update', handleThemeUpdate)
      socket.off('kicked', handleKicked)
      socket.off('room_closed', handleRoomClosed)
      caughtUp()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  function handleStartGame(options) {
    setStartError('')
    socket.emit('start_game', { code, gameId: selectedGameId, options }, (res) => {
      if (res?.error) setStartError(res.error)
    })
  }

  const gameActions = {
    startTurns: () => socket.emit('imposter_start_turns', { code }),
    nextTurn: () => socket.emit('imposter_next_turn', { code }),
    toggleVote: (votedForId) => socket.emit('imposter_toggle_vote', { code, votedForId }),
    // Shared by every game's "Custom Category / Theme / Topic" setup option.
    // AI calls can take a while; past AI_ACK_TIMEOUT_MS (well over the
    // server's own worst case) assume the server never got it / dropped.
    aiGenerateContent: (gameId, name, cb) =>
      socket.timeout(AI_ACK_TIMEOUT_MS).emit('ai_generate_content', { code, gameId, name }, (err, res) =>
        cb(err ? { error: SERVER_UNREACHABLE } : res)),
    createCategory: (gameId, name, force, cb) =>
      socket.timeout(AI_ACK_TIMEOUT_MS).emit('category_create', { code, gameId, name, force }, (err, res) =>
        cb(err ? { error: SERVER_UNREACHABLE, kind: 'failed' } : res)),
    // "Make your own" (no AI): register one of the host's saved lists.
    registerOwnCategory: (gameId, name, entries, cb) =>
      socket.timeout(10_000).emit('own_category_use', { code, gameId, name, entries }, (err, res) =>
        cb(err ? { error: SERVER_UNREACHABLE } : res)),
    removeOwnCategory: (name) => socket.emit('own_category_remove', { code, name }),
    wyrAnswer: (choice) => socket.emit('wyr_answer', { code, choice }),
    wyrReveal: () => socket.emit('wyr_reveal', { code }),
    wyrNextRound: () => socket.emit('wyr_next_round', { code }),
    wyrSubmitPrompt: (slotId, text, cb) =>
      socket.emit('wyr_submit_prompt', { code, slotId, text }, cb),
    wyrForceGenerate: () => socket.emit('wyr_force_generate', { code }),
    emojiAnswer: (guess, cb) => socket.emit('emoji_answer', { code, guess }, cb),
    emojiReveal: () => socket.emit('emoji_reveal', { code }),
    emojiNextRound: () => socket.emit('emoji_next_round', { code }),
    fibbageTruthChoose: (slotIndex, choiceIndex, cb) =>
      socket.emit('fibbage_truth_choose', { code, slotIndex, choiceIndex }, cb),
    fibbageTruthSubmit: (text, cb) => socket.emit('fibbage_truth_submit', { code, text }, cb),
    fibbageTruthForce: () => socket.emit('fibbage_truth_force', { code }),
    fibbageSubmit: (text, cb) => socket.emit('fibbage_submit', { code, text }, cb),
    fibbageStartVote: () => socket.emit('fibbage_start_vote', { code }),
    fibbageVote: (optionId, cb) => socket.emit('fibbage_vote', { code, optionId }, cb),
    fibbageReveal: () => socket.emit('fibbage_reveal', { code }),
    fibbageNextRound: () => socket.emit('fibbage_next_round', { code }),
    bmPickWitch: (witchId) => socket.emit('black_magic_pick_witch', { code, witchId }),
    bmChooseCurse: (pick) => socket.emit('black_magic_choose_curse', { code, pick }),
    bmAward: (guesserId) => socket.emit('black_magic_award', { code, guesserId }),
    bmReveal: () => socket.emit('black_magic_reveal', { code }),
    bmGiveUp: () => socket.emit('black_magic_give_up', { code }),
    bmNextRound: () => socket.emit('black_magic_next_round', { code }),
    wavelengthSubmitClue: (clue, cb) => socket.emit('wavelength_submit_clue', { code, clue }, cb),
    wavelengthGuess: (guess, cb) => socket.emit('wavelength_guess', { code, guess }, cb),
    wavelengthReveal: () => socket.emit('wavelength_reveal', { code }),
    wavelengthNextRound: () => socket.emit('wavelength_next_round', { code }),
    tabooStartRound: () => socket.emit('taboo_start_round', { code }),
    tabooGuess: (guess, cb) => socket.emit('taboo_guess', { code, guess }, cb),
    tabooGiveUp: () => socket.emit('taboo_give_up', { code }),
    tabooReveal: () => socket.emit('taboo_reveal', { code }),
    tabooNextRound: () => socket.emit('taboo_next_round', { code }),
    fakeArtistStart: () => socket.emit('fake_artist_start', { code }),
    fakeArtistSubmit: (image, cb) => socket.emit('fake_artist_submit', { code, image }, cb),
    fakeArtistStartVote: () => socket.emit('fake_artist_start_vote', { code }),
    fakeArtistVote: (targetId, cb) => socket.emit('fake_artist_vote', { code, targetId }, cb),
    fakeArtistGuess: (text, cb) => socket.emit('fake_artist_guess', { code, text }, cb),
    fakeArtistSkipGuess: () => socket.emit('fake_artist_skip_guess', { code }),
    fakeArtistNextRound: () => socket.emit('fake_artist_next_round', { code }),
    whoAmIAsk: (answer, cb) => socket.emit('who_am_i_ask', { code, answer }, cb),
    whoAmIStartGuess: (cb) => socket.emit('who_am_i_start_guess', { code }, cb),
    whoAmIGuess: (guess, cb) => socket.emit('who_am_i_guess', { code, guess }, cb),
    whoAmINextRound: () => socket.emit('who_am_i_next_round', { code }),
    alphabetSoupSubmit: (text, cb) => socket.emit('alphabet_soup_submit', { code, text }, cb),
    alphabetSoupDone: (cb) => socket.emit('alphabet_soup_done', { code }, cb),
    alphabetSoupDispute: (answerId, cb) => socket.emit('alphabet_soup_dispute', { code, answerId }, cb),
    alphabetSoupDisputeVote: (disputeId, overturn, cb) =>
      socket.emit('alphabet_soup_dispute_vote', { code, disputeId, overturn }, cb),
    alphabetSoupSettle: (cb) => socket.emit('alphabet_soup_settle', { code }, cb),
    alphabetSoupSaidIt: (turnSeq, cb) => socket.emit('alphabet_soup_said_it', { code, turnSeq }, cb),
    alphabetSoupChallenge: (answerSeq, cb) => socket.emit('alphabet_soup_challenge', { code, answerSeq }, cb),
    alphabetSoupChallengeVote: (uphold, turnSeq, cb) =>
      socket.emit('alphabet_soup_challenge_vote', { code, turnSeq, uphold }, cb),
    alphabetSoupNextRound: () => socket.emit('alphabet_soup_next_round', { code }),
    hotPotatoPass: (turnId, cb) => socket.emit('hot_potato_pass', { code, turnId }, cb),
    hotPotatoChallenge: (passSeq, cb) => socket.emit('hot_potato_challenge', { code, passSeq }, cb),
    hotPotatoVote: (valid, cb) => socket.emit('hot_potato_vote', { code, valid }, cb),
    hotPotatoNextMatch: () => socket.emit('hot_potato_next_match', { code }),
    memoryVote: (targetId, cb) => socket.emit('memory_vote', { code, targetId }, cb),
    memoryHost: (action, cb) => socket.emit('memory_host', { code, action }, cb),
    echoTap: (tile, turnId, cb) => socket.emit('echo_chain_tap', { code, tile, turnId }, cb),
    echoEnd: (cb) => socket.emit('echo_chain_end', { code }, cb),
    // Live taps arrive as their own event (never in the room state).
    // Returns the unsubscribe.
    onEchoTap: (handler) => {
      socket.on('echo_chain_tap', handler)
      return () => socket.off('echo_chain_tap', handler)
    },
    wordHeistPrompt: (promptId, cb) => socket.emit('word_heist_prompt', { code, promptId }, cb),
    wordHeistCheck: (text, cb) => socket.emit('word_heist_check', { code, text }, cb),
    wordHeistConfirm: (yes, cb) => socket.emit('word_heist_confirm', { code, yes }, cb),
    wordHeistGuess: (guess, cb) => socket.emit('word_heist_guess', { code, guess }, cb),
    wordHeistNext: (cb) => socket.emit('word_heist_next', { code }, cb),
    // Never buffered: socket.io would flush a press made while offline
    // before the seat is resumed, where it can't count. Say so instead.
    bombAct: (action, cb) =>
      socket.connected
        ? socket.emit('bomb_squad_act', { code, ...action }, cb)
        : cb?.({ ok: false, reason: 'reconnecting', message: 'Reconnecting…' }),
    bombBet: (choice, cb) => socket.emit('bomb_squad_bet', { code, choice }, cb),
    // "All pairs at once": which pair to skip (one at a time: the current one).
    bombSkip: (groupId = null, cb) => socket.emit('bomb_squad_skip', { code, groupId }, cb),
    bombPairs: (cb) => socket.emit('bomb_squad_pairs', { code }, cb),
    backToLobby: () => socket.emit('back_to_lobby', { code }),
    setPlayerColor: (color) => socket.emit('set_player_color', { code, color }),
    kickPlayer: (playerId) => socket.emit('kick_player', { code, playerId }),
    hostForceAdvance: () => socket.emit('host_force_advance', { code }),
    tournamentStart: () => socket.emit('tournament_start', { code }),
    tournamentNext: () => socket.emit('tournament_next', { code }),
    tournamentWheelReady: () => socket.emit('tournament_wheel_ready', { code }),
    tournamentIntroStart: (options, cb) => socket.emit('tournament_intro_start', { code, options }, cb),
    tournamentSkip: (cb) => socket.emit('tournament_skip', { code }, cb),
    tournamentReplace: (gameId, cb) => socket.emit('tournament_replace', { code, gameId }, cb),
    tournamentEnd: () => socket.emit('tournament_end', { code }),
    setChaosFrequency: (frequency) => socket.emit('chaos_set_frequency', { code, frequency }),
    chaosWager: (cb) => socket.emit('chaos_wager', { code }, cb),
    chaosDisableTarget: (targetId, cb) =>
      socket.emit('chaos_disable_target', { code, targetId }, cb),
  }

  // Passed to every game's <Setup> (standalone and inside Tournament Mode)
  // so its "Custom Category / Theme / Topic" option can list this room's
  // already-generated batches and request new ones. The Setup keys into
  // `aiContent` by its own `gameId`.
  const aiProps = {
    aiContent: room?.aiContent ?? {},
    aiEnabled: room?.aiContentEnabled ?? false,
    onGenerateContent: gameActions.aiGenerateContent,
    // "Make your own" categories registered in this room (names only) and
    // the call that registers one.
    ownContent: room?.ownContent ?? {},
    onUseOwnCategory: gameActions.registerOwnCategory,
    onRemoveOwnCategory: gameActions.removeOwnCategory,
    // Alphabet Soup + Hot Potato's shared category selector: the room's
    // custom categories and its "Create category".
    customCategories: room?.customCategories ?? [],
    onCreateCategory: gameActions.createCategory,
  }

  function handleTournamentConfigure(cfg) {
    setStartError('')
    socket.emit('tournament_configure', { code, ...cfg }, (res) => {
      if (res?.error) setStartError(res.error)
      else setHostFlow('idle')
    })
  }

  // The active screen. Wrapped in an IIFE so the persistent host panel
  // below can be rendered alongside whichever branch wins, without
  // repeating it in every return.
  const screen = (() => {
  if (kicked) {
    return (
      <div className="screen center">
        <p className="hint center-text">You've been removed from the room by the host.</p>
        <p className="hint center-text">You can rejoin any time with the room code.</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          Back to Home
        </button>
      </div>
    )
  }

  if (roomClosed) {
    return (
      <div className="screen center">
        <p className="hint center-text">This room was closed after a long time with no activity.</p>
        <p className="hint center-text">Start a fresh room to play again.</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          Back to Home
        </button>
      </div>
    )
  }

  if (error && redirectedRef.current) {
    return (
      <div className="screen center">
        <p className="error">{error}</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          Back to Home
        </button>
      </div>
    )
  }

  if (!room) {
    return (
      <div className="screen center">
        {!connected && <p className="hint">Connecting…</p>}
      </div>
    )
  }

  const disconnectedPlayers = (room.players ?? []).filter((p) => !p.connected)

  // --- Tournament Mode takes over the whole screen while it's active.
  // The "playing" phase falls through to the normal game rendering below;
  // every other phase is a tournament-layer screen.
  const tour = room.tournament
  if (tour?.active && tour.phase !== 'playing') {
    const wrap = (node) => (
      <>
        <ConnectionBanners
          connected={connected}
          disconnectedPlayers={disconnectedPlayers}
        />
        <FirstTimeWalkthrough walkthroughKey="tournament" seenKey="tournament" room={room} myId={myPlayerId} />
        <StepBadge walkthroughKey="tournament" phase={tour.phase} />
        {node}
      </>
    )
    if (tour.phase === 'lineup')
      return wrap(
        <TournamentLineup t={tour} isHost={isHost} onStart={gameActions.tournamentStart} />
      )
    if (tour.phase === 'wheel')
      return wrap(
        <TournamentWheel t={tour} isHost={isHost} onReady={gameActions.tournamentWheelReady} />
      )
    if (tour.phase === 'intro')
      return wrap(
        <TournamentIntro
          t={tour}
          isHost={isHost}
          playerCount={room.players.length}
          playedGameIds={room.playedGameIds ?? []}
          savedByGame={room.gameSettings ?? {}}
          onStart={gameActions.tournamentIntroStart}
          onSkip={gameActions.tournamentSkip}
          onReplace={gameActions.tournamentReplace}
          {...aiProps}
        />
      )
    if (tour.phase === 'between')
      return wrap(
        <TournamentBetween
          t={tour}
          players={room.players}
          myId={myPlayerId}
          isHost={isHost}
          onNext={gameActions.tournamentNext}
        />
      )
    if (tour.phase === 'complete')
      return wrap(
        <TournamentComplete
          t={tour}
          players={room.players}
          myId={myPlayerId}
          isHost={isHost}
          onDone={gameActions.tournamentEnd}
        />
      )
  }

  // A game is running — hand off to that game's own component. Every game
  // in the registry takes the same props: the public game state, the
  // player list, this client's own private role data, and a bundle of
  // action callbacks that emit that game's socket events.
  if (room.status === 'in-game' && room.game) {
    const activeGame = getGame(room.game.id)
    if (!activeGame) return null
    const wtKey = walkthroughKeyForGame(room.game)
    return (
      <>
        <ConnectionBanners
          connected={connected}
          disconnectedPlayers={disconnectedPlayers}
        />
        <FirstTimeWalkthrough
          walkthroughKey={wtKey}
          seenKey={seenKeyForGame(room.game.id)}
          room={room}
          myId={myPlayerId}
          deferred={walkthroughDeferred(room.game, myPlayerId)}
        />
        <StepBadge walkthroughKey={wtKey} phase={room.game.phase} />
        <activeGame.Game
          game={room.game}
          players={room.players}
          myRole={myRole}
          isHost={isHost}
          myId={myPlayerId}
          actions={gameActions}
        />
        <HowToPlay gameId={room.game.id} variant="fab" walkthroughKey={wtKey} />
      </>
    )
  }

  // Any player opened the browse-only Game Catalogue from the lobby.
  if (showCatalogue) {
    return (
      <GameMenu
        isHost={false}
        roomCode={code}
        playerCount={room.players.length}
        playedGameIds={room.playedGameIds ?? []}
        onBack={() => setShowCatalogue(false)}
      />
    )
  }

  // Host chose "Tournament Mode" from the lobby — configure it.
  if (isHost && hostFlow === 'tournament') {
    return (
      <TournamentSetup
        playerCount={room.players.length}
        playedGameIds={room.playedGameIds ?? []}
        savedByGame={room.gameSettings ?? {}}
        onConfigure={handleTournamentConfigure}
        onCancel={() => setHostFlow('idle')}
        {...aiProps}
      />
    )
  }

  // Host clicked "Start Game" — show the picker.
  if (isHost && hostFlow === 'menu') {
    return (
      <GameMenu
        isHost
        roomCode={code}
        playerCount={room.players.length}
        playedGameIds={room.playedGameIds ?? []}
        onContinue={(gameId) => {
          setStartError('')
          setSelectedGameId(gameId)
          setHostFlow('configure')
        }}
        onBack={() => setHostFlow('idle')}
      />
    )
  }

  // Host picked a game — show that game's own setup form.
  if (isHost && hostFlow === 'configure') {
    const selectedGame = getGame(selectedGameId)
    return (
      <selectedGame.Setup
        gameId={selectedGameId}
        playerCount={room.players.length}
        saved={room.gameSettings?.[selectedGameId]}
        onStart={handleStartGame}
        onCancel={() => setHostFlow('menu')}
        error={startError}
        {...aiProps}
        // Bomb Squad's team preview + re-roll (other games ignore these).
        players={room.players}
        bombSquadPairing={room.bombSquadPairing}
        onRerollPairs={gameActions.bombPairs}
      />
    )
  }

  return (
    <>
      <ConnectionBanners
        connected={connected}
        disconnectedPlayers={disconnectedPlayers}
      />
      <LobbyView
        code={code}
        players={room.players}
        isHost={isHost}
        myPlayerId={myPlayerId}
        baseUrl={baseUrl}
        chaosFrequency={room.chaos?.frequency ?? 'off'}
        onSetChaosFrequency={gameActions.setChaosFrequency}
        theme={theme}
        onSetTheme={setRoomTheme}
        onStartGame={() => setHostFlow('menu')}
        onTournament={() => setHostFlow('tournament')}
        onCatalogue={() => setShowCatalogue(true)}
        onPickColor={gameActions.setPlayerColor}
      />
    </>
  )
  })()

  return (
    <>
      {room?.status === 'in-game' && room?.chaos?.event && (
        <ChaosStatusBar
          event={room.chaos.event}
          players={room.players}
          myId={myPlayerId}
          actions={gameActions}
        />
      )}
      <PhaseSheet phaseKey={stageKey(room)} quiet={isQuietPhase(room)} color={accentHex(stageGame(room))} />
      {screen}
      {room?.chaos?.event && (
        <ChaosOverlay
          key={room.chaos.event.roundKey}
          event={room.chaos.event}
          players={room.players ?? []}
          myId={myPlayerId}
          myScore={
            (room.game?.scores ?? []).find((s) => s.playerId === myPlayerId)?.score ?? 0
          }
          actions={gameActions}
        />
      )}
      {room?.status === 'in-game' &&
        room?.chaos?.event?.modifier?.id === 'countdown-chaos' &&
        room.chaos.event.roundKey ===
          `${room.game?.id}:${room.game?.roundIndex}` && (
          <ChaosVignette game={room.game} />
        )}
      {isHost && room && !kicked && !roomClosed && (
        <HostControls
          room={room}
          myPlayerId={myPlayerId}
          theme={theme}
          onSetTheme={setRoomTheme}
          onKick={gameActions.kickPlayer}
          onForceAdvance={gameActions.hostForceAdvance}
          onEndGame={gameActions.backToLobby}
        />
      )}
    </>
  )
}

// What counts as a new stage for the sliding sheet: each phase and round of
// a game, each tournament screen, and going to or from the lobby.
function stageKey(room) {
  if (!room) return null
  const t = room.tournament
  if (t?.active && t.phase !== 'playing') return `tour:${t.phase}:${t.currentIndex}`
  return room.status === 'in-game' && room.game ? `game:${room.game.id}:${room.game.phase}:${room.game.roundIndex ?? 0}` : 'lobby'
}

function isQuietPhase(room) {
  const { id, phase } = room?.game ?? {}
  return !!catalogEntry(id)?.quietPhases?.includes(phase)
}

function stageGame(room) {
  return room?.game?.id ?? room?.tournament?.pendingGame?.id
}

// Two thin status strips shown above whatever screen is active, so a
// disconnect is never silent — for this device OR for anyone else.
function ConnectionBanners({ connected, disconnectedPlayers }) {
  if (connected && disconnectedPlayers.length === 0) return null

  return (
    <div className="conn-banners">
      {!connected && (
        <p className="conn-banner conn-banner-self">
          Connection lost — reconnecting…
        </p>
      )}
      {disconnectedPlayers.length > 0 && (
        <p className="conn-banner conn-banner-others">
          {disconnectedPlayers.map((p) => p.name).join(', ')}{' '}
          {disconnectedPlayers.length === 1 ? 'has' : 'have'} disconnected —
          holding their spot for a moment…
        </p>
      )}
    </div>
  )
}
