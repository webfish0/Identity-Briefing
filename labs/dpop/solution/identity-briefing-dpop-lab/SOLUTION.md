# Reference answer · open after prediction

client/demo.mjs retains the token and target in one iteration. The second fetch uses the DPoP authorisation scheme and omits the proof header. The observed comparison is checked against 200 then 401. A successful process exit includes that expected rejection. Use the same build/run commands as the exercise; rebuild the demo image after each edit because its Dockerfile COPY embeds the script.

This checks an omitted proof only. It does not test replay or a wrong-key proof, user sign-in, or access to Nadia’s expenses. HTTP and the published demo credentials are lab-only.
