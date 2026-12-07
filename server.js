const express = require("express")
const util = require("./util")

const app = express()
app.set("trust proxy", "loopback")
app.use(express.urlencoded({ extended: false }))
app.use(util.readSession)

app.post("/login", util.login)
app.post("/logout", util.logout)
app.get("/", util.showHome)

app.get("/device/:id", util.scan)
app.get("/rack/:id", util.scan)

app.listen(8080, () => console.log("Listening on http://localhost:8080"))
