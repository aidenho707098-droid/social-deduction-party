import { useState } from 'react'

// A role-reveal screen's private role, once it has arrived, kept for as long
// as the screen is up. Our own reconnect clears `role` for a moment, and that
// must not blank the card or deal it again. Null until the first one arrives.
export function useKeptRole(role) {
  const [kept, setKept] = useState(role)
  if (role && role !== kept) setKept(role)
  return role ?? kept
}
