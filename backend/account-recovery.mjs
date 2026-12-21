import { createHash, randomBytes } from "node:crypto";
import { all, atomic, db } from "./database.mjs";

const name = process.argv[2];
const pending = () => all("recovery").filter(r => r.expires > Date.now());
if (!name) {
  for (const request of pending()) {
    const user = all("user").find(u => u.id === request.id);
    if (user) console.log(user.name, new Date(request.expires).toISOString());
  }
} else {
  const raw = randomBytes(24).toString("hex");
  atomic(() => {
    const user = all("user").find(u => u.name === name);
    if (!user || !pending().some(r => r.id === user.id))
      throw Error("No active request for this username");
    db.prepare("DELETE FROM recovery_tokens WHERE user=?").run(user.id);
    db.prepare("INSERT INTO recovery_tokens VALUES(?,?,?,0)").run(
      createHash("sha256").update(raw).digest("hex"), user.id, Date.now() + 900000
    );
    db.prepare("DELETE FROM records WHERE kind='recovery' AND id=?").run(user.id);
  });
  console.log(raw);
}
