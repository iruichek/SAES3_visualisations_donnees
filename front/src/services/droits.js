export function exigerSession(session) {
  const sessionId = typeof session === 'string' ? session.trim() : session?.sessionId
  if (!sessionId) {
    throw new Error('Authentification requise.')
  }
  return sessionId
}

export function exigerRole(session, role) {
  exigerSession(session)
  if (session?.user?.role !== role) {
    throw new Error('Droits insuffisants.')
  }
}
