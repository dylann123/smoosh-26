require("dotenv").config({ quiet: true })
const { SerialPort, ReadlineParser } = require("serialport")
const { setTimeout: delay } = require("timers/promises")

async function checkScooter() {
	const ports = await SerialPort.list()
	const usbPorts = ports.filter(port => /usbmodem|usbserial|ttyACM|ttyUSB/i.test(port.path))
	const path = process.env.ARDUINO_PORT || (usbPorts.length === 1 ? usbPorts[0].path : null)
	if (!path) throw new Error("Set ARDUINO_PORT to the Arduino's serial port.")

	const port = new SerialPort({ path, baudRate: 9600, autoOpen: false })
	const lines = port.pipe(new ReadlineParser())
	port.on("error", () => {}) // Request errors are handled below; avoid unhandled stream errors.
	try {
		await new Promise((resolve, reject) => port.open(error => error ? reject(error) : resolve()))
		await delay(2000) // Opening USB serial resets many Arduino boards.
		return await new Promise((resolve, reject) => {
			const timer = setTimeout(() => finish(new Error("Arduino did not respond.")), 8000)
			function finish(error, detected) {
				clearTimeout(timer)
				lines.removeListener("data", onLine)
				port.removeListener("error", onError)
				port.removeListener("close", onClose)
				error ? reject(error) : resolve(detected)
			}
			function onLine(line) {
				if (line.trim() === "true") finish(null, true)
				if (line.trim() === "false") finish(null, false)
			}
			const onError = error => finish(error)
			const onClose = () => finish(new Error("Arduino disconnected."))
			lines.on("data", onLine)
			port.on("error", onError)
			port.on("close", onClose)
			port.write("SCAN\n", error => { if (error) finish(error) })
		})
	} finally {
		if (port.isOpen) await new Promise(resolve => port.close(resolve))
	}
}

module.exports = { checkScooter }
