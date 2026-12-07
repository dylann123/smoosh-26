const fs = require("fs")
const os = require("os")
const arduino = require("./arduino")

const stateFile = `${__dirname}/state.json`
const initialState = { users: {}, racks: { "1": { deviceId: "1" }, "2": { deviceId: null } }, devices: { "1": { rackId: "1" } }, rentals: [] }
const savedState = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, "utf8")) : null
const state = savedState?.users ? savedState : { ...initialState, legacyUsers: savedState || {} }
let scanning = false
const homePage = fs.readFileSync(`${__dirname}/index.html`, "utf8")

function validId(id) {
	return typeof id === "string" && /^[a-zA-Z0-9]{6}$/.test(id)
}

function validRack(rackId) {
	return /^\d+$/.test(rackId)
}

function rememberId(req, res, id) {
	res.cookie("computingId", id, {
		maxAge: 400 * 24 * 60 * 60 * 1000,
		httpOnly: true,
		sameSite: "lax",
		secure: req.secure
	})
}

function readSession(req, res, next) {
	res.set("Cache-Control", "no-store")
	const cookies = (req.headers.cookie || "").split(";").map(cookie => cookie.trim())
	const id = cookies.find(cookie => cookie.startsWith("computingId="))?.slice("computingId=".length)
	req.computingId = validId(id) ? id : null
	if (req.computingId) rememberId(req, res, req.computingId)
	next()
}

function showLogin(res) {
	res.sendFile(`${__dirname}/login.html`)
}

function showHome(req, res) {
	if (!req.computingId) return showLogin(res)
	const hasScooter = Boolean(state.users[req.computingId]?.deviceId)
	res.send(homePage
		.replace("{{computingId}}", req.computingId)
		.replace("{{scooterStatus}}", hasScooter ? "You have a scooter checked out." : "You have no scooter checked out."))
}

function login(req, res) {
	const { id } = req.body
	if (!validId(id)) return res.status(400).send("Invalid computing ID")
	rememberId(req, res, id)
	res.sendStatus(204)
}

function logout(req, res) {
	res.clearCookie("computingId")
	res.redirect(303, "/")
}

async function scan(req, res) {
	const { id } = req.params
	if (!validRack(id)) return res.sendStatus(404)
	if (!req.computingId) return showLogin(res)
	if (req.method !== "GET") return res.sendStatus(405)
	if (scanning) return res.status(409).send("Another scan is being processed. Please try again.")

	const userId = req.computingId
	const rental = state.users[userId]
	const checkout = req.path.startsWith("/device/")
	const deviceId = checkout ? id : rental?.deviceId
	const device = state.devices[deviceId]
	const rackId = checkout ? device?.rackId : id
	const rack = state.racks[rackId]

	if (checkout && rental?.deviceId) return res.status(409).send("You already have a scooter.")
	if (!checkout && !deviceId) return res.status(409).send("You have no scooter to return.")
	if (!device || !rack) return res.status(404).send("Unknown device or rack.")
	if (checkout && rack.deviceId !== deviceId) return res.status(409).send("This device is not available in a rack.")
	if (!checkout && rack.deviceId) return res.status(409).send("This rack already has a device.")

	scanning = true
	try {
		if (!await arduino.checkScooter()) return res.status(409).send("Error: No scooter found at rack. Please place a scooter in the rack before checking out.")

		const updated = JSON.parse(JSON.stringify(state))
		if (checkout) {
			updated.users[userId] = { deviceId, fromRack: rackId, checkedOutAt: new Date().toISOString() }
			updated.racks[rackId].deviceId = null
			updated.devices[deviceId].rackId = null
		} else {
			updated.rentals.push({ userId, ...rental, toRack: rackId, returnedAt: new Date().toISOString() })
			updated.users[userId] = null
			updated.racks[rackId].deviceId = deviceId
			updated.devices[deviceId].rackId = rackId
		}
		fs.writeFileSync(stateFile + ".tmp", JSON.stringify(updated, null, 2))
		fs.renameSync(stateFile + ".tmp", stateFile)
		Object.assign(state, updated)
		res.redirect("/")
	} catch (error) {
		console.error(error)
		res.status(503).send("Could not complete the scan. Nothing changed; check the Arduino connection and server logs.")
	} finally {
		scanning = false
	}
}

function getIp() {
	for (const interfaces of Object.values(os.networkInterfaces())) {
		const address = interfaces.find(iface => iface.family === "IPv4" && !iface.internal)
		if (address) return address.address
	}
	return "127.0.0.1"
}

module.exports = { readSession, showLogin, showHome, login, logout, scan, getIp }
