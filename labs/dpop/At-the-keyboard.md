# Identity Labs · DPoP at the keyboard

*A workshop from Identity Briefing · macOS edition*

Nadia opens her expenses app. It sends an access token to the expenses API. If somebody copied that token, could they use it on its own?

We'll try that with a small application called **app A**. Keycloak issues a token, app A calls a Spring API, and the API replies with a greeting. We use a service account so there's no sign-in screen or real expenses data. We'll build the supplied application and API, then write a second request together in `client/demo.mjs`.

**Before you begin** — You'll need Terminal, a plain text code editor, [Podman on macOS](https://podman.io/docs/installation), a [Compose provider](https://docs.podman.io/en/latest/markdown/podman-compose.1.html) and internet access for the first build. This walkthrough uses Podman 5.8.2 with Docker Compose 2.38.2. Java, Maven and Node run in containers. The first downloads can take a while. Keep this terminal open throughout.

## 1 · Find the files

Save the [exercise ZIP](downloads/Identity-Labs-DPoP-Starter.zip?raw=true) in Downloads. If you have the earlier demonstration with the same name, keep it separately. Use the edition with a space for your second request.

~~~sh
cd ~/Downloads
ls Identity-Labs-DPoP-Starter.zip
~~~

Check that the filename matches the download. If it doesn't appear, check Downloads in Finder. Safari may have expanded it for you. In that case, locate the original ZIP or download it again with automatic opening turned off.

~~~sh
mkdir identity-labs-first-run
unzip Identity-Labs-DPoP-Starter.zip -d identity-labs-first-run
cd identity-labs-first-run/identity-briefing-dpop-lab
pwd
ls -a
open .
~~~

`mkdir` makes an empty folder. If it already exists, stop and choose a new name in all three lines. The `-d` option tells unzip where to put the contents. `pwd` prints where you're standing. Look for the ending `identity-briefing-dpop-lab`. The `-a` option includes hidden entries. The dot in `open .` means the current directory. Drag that folder from Finder into your editor. In Finder, **Command–Shift–full stop** toggles hidden files.

Open START-HERE.md and look for **YOUR TURN** in client/demo.mjs. If the comparison is already written, switch back to the exercise ZIP.

## 2 · Check the tools

~~~sh
podman --version
podman machine list
podman compose version
~~~

The first command identifies the container tool. The second lists the Linux machines Podman uses on a Mac. If the default machine exists but is stopped, run `podman machine start`. If the list is empty, first create one with `podman machine init`, then start it. The third command checks the separate tool that reads our service definitions. A message naming an external provider is normal. If no version follows, sort out the provider before continuing.

## 3 · Look round the project

Open **compose.yaml**. Find `keycloak`, `api` and `demo`. One is a ready-made image. The other two have a build folder each. An image is the packaged software. A container is a running instance. Follow the service names through the files below as we use them.

| Open in the editor | Find this before moving on |
| --- | --- |
| LICENSE | The terms for reusing the supplied code. |
| keycloak/dpop-lab-realm.json | Find app-a, service accounts, the bound-token setting and the demo-api audience. The secret identifies the service to Keycloak. Use only these dummy credentials. |
| api/pom.xml and api/.dockerignore | Maven gets Spring's web and security libraries. The ignore file keeps local build output out of the image build. |
| api/Dockerfile | Maven packages the source into a JAR. The second stage copies it into a Java runtime and starts it. |
| api/src/main/resources/application.yaml | The issuer, the location of its public signing keys and the intended API audience. |
| api/src/main/java/lab/DemoApi.java | Follow the security rules down to the two routes. Health is open. The hello route requires a key binding. Spring's DPoP support verifies the proof. Finding a thumbprint alone isn't sufficient. |
| client/package.json and client/package-lock.json | Find oauth4webapi in both. The first declares the dependency. The second records what npm should install. |
| client/.dockerignore and client/Dockerfile | Local node_modules stays out. The image installs the locked dependencies with npm ci, copies demo.mjs and starts Node. Remember that copy step when we edit the file. |
| client/demo.mjs | Find the target URL, the readiness checks, key generation, the token request and the first API call. Leave the editor here. |

## 4 · Build and connect

~~~sh
export COMPOSE_PROJECT_NAME=identity-lab-welcome
podman pull --policy=missing quay.io/keycloak/keycloak:26.8.3
podman compose build api demo
podman compose up -d --no-build --pull never keycloak api
podman compose ps
~~~

1. `export` gives subsequent commands a common project name. Choose a different name if yours is already in use.
2. `pull` uses the same Keycloak image and version as compose.yaml. With `--policy=missing`, Podman downloads it only if it's absent. If the registry refuses a connection and there's no local copy, check connectivity before continuing.
3. `build` reads the two Dockerfiles and makes images for the API and client. Wait for the prompt to return. Stop if the build reports an error.
4. `up` starts just the two named services. `-d` leaves them running in the background. `--no-build` and `--pull never` tell Compose to use the images already here.
5. `ps` shows the project containers. Look for Keycloak and the API. The client hasn't run yet. Both services live inside the lab network, so there's no web page to open on your Mac.

<details>
<summary>If the build reports a missing docker-credential-desktop helper</summary>

Some Macs still point to a Docker Desktop helper after it's been removed. For this public-image lab only, use a temporary empty configuration. First check that `ls ~/.docker/cli-plugins/docker-compose` finds the provider. If yours is elsewhere, substitute its installed path.

~~~sh
export DOCKER_CONFIG="$(mktemp -d)"
echo '{}' > "$DOCKER_CONFIG/config.json"
export PODMAN_COMPOSE_PROVIDER="$HOME/.docker/cli-plugins/docker-compose"
~~~

`mktemp -d` creates a fresh directory. The shell puts its path into DOCKER_CONFIG. The next line writes an empty settings object there. The third points Podman at the existing provider. Retry the build in this terminal. Closing the terminal after step 7 discards the overrides. Your usual credentials file is untouched.

</details>

## 5 · Make the first call

~~~sh
podman compose run --rm --no-deps --pull never demo
echo $?
~~~

`run` starts the demo service once. `--rm` removes that container when it finishes. `--no-deps` leaves the other two services as they are. Run `echo $?` straight afterwards to print the previous command's exit status. Look for **HTTP 200** and **0**.

If the client times out, use `podman compose logs --tail=30 keycloak api` to read the last 30 lines from each service. Running containers can still be starting up. Check the logs, then repeat the call when both are ready.

In the editor, follow the readiness checks to Keycloak's discovery document and the API's health endpoint. The client creates a key pair. The DPoP handle lets the library sign a proof when asking Keycloak for a token, then a fresh proof when calling the API. If the server requests a nonce, the helper retries once with that server-supplied value. The printed thumbprint identifies a public key. Never print the private key or access token.

## 6 · Your turn

**Pause here.** In the first call, the library sends two headers. One carries the access token. The other carries a signed proof. What would happen if we kept only the first header?

At the exercise marker in `client/demo.mjs`, inside the same function and scope as the first call, add these lines. Save the file.

~~~js
const second = await fetch(target, {
  headers: { Authorization: 'DPoP ' + token.access_token }
})
console.log('Second request returned', second.status)
~~~

`fetch` makes a GET request by default. `target` is still the same URL. The space after DPoP separates the scheme from the token. We're using the existing token variable and leaving out the separate proof header. `await` waits for the response. We print just its status.

**Try it before rebuilding.** With the edit saved on your Mac, run the existing image once more.

~~~sh
podman compose run --rm --no-deps --pull never demo
~~~

Where's the new line? Look back at `COPY demo.mjs .` in client/Dockerfile. The container still has the earlier copy. Now rebuild only the client and run it again.

~~~sh
podman compose build demo
podman compose run --rm --no-deps --pull never demo
echo $?
~~~

The rebuild picks up the file copied by the Dockerfile. Compare the two results **within this run**. Restarting the client creates a fresh key and obtains a new token. If the second line is missing, check that you saved the file in the right folder and rebuilt demo.

<details>
<summary>Open after you've run the comparison</summary>

The first call should return **200** and the second **401**. This API requires evidence that the caller holds the private key associated with the token. The copied token alone didn't provide that evidence. Add `assert.equal(second.status, 401)` below your log line, save and repeat the build and run. Now the exit status also checks your prediction. Without that assertion, zero alone doesn't verify the second response.

We haven't tested a proof signed with another key or replayed a proof. We haven't decided whether Nadia may read a particular claim either. That's a separate authorisation decision. This isolated demonstration uses HTTP and dummy credentials. Keep TLS in a deployed service. See [RFC 9449](https://www.rfc-editor.org/rfc/rfc9449.html).

</details>

## 7 · Finish up

~~~sh
podman compose down
podman compose ps -a
~~~

`down` removes this project's services and network. With `-a`, the listing includes stopped containers too. Expect only headings. Your files and images remain. Undo the exercise lines in your editor and save if you'd like to start afresh. Rebuild demo before running it again.

One last question for the journey home. Which key does Spring use to check who issued the token, and which key does it use to check who made the request?

<details>
<summary>Check your explanation</summary>

Spring checks the token signature with Keycloak's public key. It checks the proof with the application's public key and matches the thumbprint of that key to the binding in the token. See [Spring Security's DPoP documentation](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/dpop-tokens.html).

</details>
