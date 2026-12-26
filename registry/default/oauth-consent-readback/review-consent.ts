// Bollard UI — oauth-consent-readback · MIT licence · https://bollard-ui.vercel.app/components/oauth-consent-readback

export interface ConsentScope {
  id: string
  label: string
  description?: string
  required?: boolean
  risk?: "low" | "medium" | "high"
}

export interface ConsentRequest {
  appName: string
  account: string
  redirectUri: string
  scopes: ConsentScope[]
  previouslyGranted?: string[]
  clientId?: string
  previousClientId?: string
}

export interface ConsentReview {
  host: string
  localRedirect: boolean
  newScopes: ConsentScope[]
  expanded: boolean
  clientChanged: boolean
  risky: ConsentScope[]
}

export function redirectHost(uri: string) {
  try {
    return new URL(uri).host || uri
  } catch {
    return uri
  }
}

export function isLocalRedirect(uri: string) {
  try {
    const url = new URL(uri)
    const customScheme = url.protocol !== "http:" && url.protocol !== "https:"
    return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]" || customScheme
  } catch {
    return /^(localhost|127\.0\.0\.1)/i.test(uri)
  }
}

/** Reads an OAuth / MCP consent request back as account, app, scopes and return host. */
export function reviewConsent(request: ConsentRequest): ConsentReview {
  const previous = new Set(request.previouslyGranted ?? [])
  const newScopes = request.scopes.filter((scope) => !previous.has(scope.id))
  return {
    host: redirectHost(request.redirectUri),
    localRedirect: isLocalRedirect(request.redirectUri),
    newScopes,
    expanded: previous.size > 0 && newScopes.length > 0,
    clientChanged: Boolean(request.previousClientId && request.clientId && request.previousClientId !== request.clientId),
    risky: request.scopes.filter((scope) => scope.risk === "high" || /delete|write|admin|pay/i.test(scope.id + scope.label)),
  }
}
