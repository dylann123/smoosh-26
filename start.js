const { spawn } = require("child_process")

const server = spawn(process.execPath, ["server.js"], { stdio: "inherit", cwd: __dirname })
const tunnel = spawn("ngrok", ["http", "8080", "--url", "https://petted-smokiness-disperser.ngrok-free.dev"], { stdio: "inherit" })
let stopping = false
function stop(code = 0) {
	if (stopping) return
	stopping = true
	server.kill()
	tunnel.kill()
	process.exitCode = code
}
for (const child of [server, tunnel]) {
	child.on("error", error => { console.error(error.message); stop(1) })
	child.on("exit", code => stop(code || 0))
}
process.on("SIGINT", () => stop())
process.on("SIGTERM", () => stop())
