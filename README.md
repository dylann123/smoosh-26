# qr-server

Install with `npm install`. Run `npm start` to launch port 8080 and ngrok at https://petted-smokiness-disperser.ngrok-free.dev. Ngrok must be installed and authenticated. `npm run local` starts only the server.

Open `/` and enter a six-character alphanumeric computing ID. The cookie renews for 400 days on visits, subject to browser limits. Sign out clears the cookie, keeping any active rental.

## Scanning

- `/device/1`: check out device `1`. The user receives the device, its rack becomes empty, and its rack location becomes `null`.
- `/rack/2`: return the user's device to rack `2`. This clears the user's rental, updates the rack and device location, and adds a completed rental to `rentals` with checkout/return timestamps.

Numeric IDs are strings. Checkout requires an available device and no active rental. Return requires an active rental and an empty rack, including the original checkout rack. Repeated checkout or return scans are rejected. The old `/:rackId` route is removed.

`state.json` contains `users`, `racks`, `devices`, and `rentals`. The mock starts with device `1` at rack `1` and an empty rack `2`. To configure more devices/racks, stop the server and edit both corresponding entries. Old-format data is retained as `legacyUsers`; old rentals cannot identify devices and are not treated as active rentals.

## Arduino

Upload `smoosh/smoosh.ino` from this project to the Arduino. It uses trigger pin 9, echo pin 10, and LED pin 4. This is the updated copy of the original sketch from `~/Downloads/smoosh`; that original file was not changed.

Close Arduino Serial Monitor before starting the server. A single USB serial port is detected automatically, or set `ARDUINO_PORT=/dev/cu.usbmodem2101` in `.env` to choose one explicitly. Serial runs at 9600 baud.

For each eligible scan, the server sends `SCAN`. The Arduino takes a fresh reading: an echo closer than 5 cm permits the scan; no echo or a reading of 5 cm or more rejects it without changing state. Accepted scans return `true` immediately and flash the LED six times over three seconds using `millis()`, while serial input and sensor readings continue. The usual proximity LED behavior resumes afterward. Another accepted scan restarts the three-second blink. Failed checks return `false` without flashing. Disconnected hardware and timeouts do not update state. There is no always-true fallback.

This mock uses one Arduino sensor for all rack/device IDs. Only one scan is processed at a time. IDs are self-reported, with no password check.
