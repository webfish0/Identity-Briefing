import assert from 'node:assert/strict'
import * as oauth from 'oauth4webapi'

const issuer = new URL(process.env.ISSUER_URL ?? 'http://keycloak:8080/realms/dpop-lab')
const api = new URL(process.env.API_URL ?? 'http://api:8080')
const target = new URL('/api/hello', api)
// Permit cleartext only for the private Compose network or a loopback smoke test.
const localHosts = new Set(['127.0.0.1', 'localhost', 'keycloak', 'api'])
for (const url of [issuer, api]) {
  assert(url.protocol === 'https:' || (url.protocol === 'http:' && localHosts.has(url.hostname)),
    'Cleartext is only for the isolated demonstration')
}
const demoOnly = { [oauth.allowInsecureRequests]: true }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function ready(url) {
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1500) })
      if (r.ok) return r
    } catch { /* Still starting. */ }
    await sleep(1000)
  }
  throw new Error('Timed out waiting for ' + url)
}

async function withNonce(request) {
  try { return await request() }
  catch (error) {
    if (!oauth.isDPoPNonceError(error)) throw error
    return request() // Single retry; the library signs a fresh proof with the nonce.
  }
}

async function main() {
  const metadata = await ready(new URL(issuer.href + '/.well-known/openid-configuration'))
  const as = await oauth.processDiscoveryResponse(issuer, metadata)
  await ready(new URL('/health', api))
  console.log('Keycloak issuer and protected API are ready.')
  for (const name of ['app-a']) {
    const client = { client_id: name }
    const keys = await oauth.generateKeyPair('ES256')
    const handle = oauth.DPoP(client, keys)
    const auth = oauth.ClientSecretBasic('demo-' + name + '-secret')
    const token = await withNonce(async () => oauth.processClientCredentialsResponse(
      as, client, await oauth.clientCredentialsGrantRequest(as, client, auth, {}, {...demoOnly, DPoP: handle})
    ))
    assert.equal(token.token_type.toLowerCase(), 'dpop')
    // Decode only to display safe fields; the API verifies the actual signed JWT.
    const claims = JSON.parse(Buffer.from(token.access_token.split('.')[1], 'base64url'))
    assert.match(claims.cnf?.jkt ?? '', /^[A-Za-z0-9_-]{43}$/)
    assert([claims.aud].flat().includes('demo-api'))
    console.log(name + ': DPoP token issued; public key thumbprint ' + claims.cnf.jkt)

    const response = await withNonce(() =>
      oauth.protectedResourceRequest(token.access_token, 'GET', target, undefined, undefined,
        {...demoOnly, DPoP: handle})
    )
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.client, name)
    console.log(name + ': correct proof → HTTP 200')
    // YOUR TURN: write a second request here, inside this same iteration.
    // Keep target and token.access_token unchanged. Leave out the proof.
    // Predict the response, then print its status before adding an assertion.
    // Do not log the access token, raw headers or private key.
  }
  console.log('PASS: app-a baseline completed.')
}
main().catch(error => {
  // Never print raw HTTP headers or tokens.
  if (error.code === "OAUTH_WWW_AUTHENTICATE_CHALLENGE") {
    for (const entry of error.cause ?? []) console.error(entry.scheme, entry.parameters?.error, entry.parameters?.error_description)
  }
  console.error('Demo failed:', error.message, error.code ?? '', error.cause?.code ?? '')
  process.exitCode = 1
})
