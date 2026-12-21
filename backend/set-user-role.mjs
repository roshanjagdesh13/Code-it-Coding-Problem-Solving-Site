import { all, put } from "./database.mjs";
const [, , name, role] = process.argv;
const u = all("user").find((x) => x.name === name);
if (!u || !["student", "reviewer", "admin"].includes(role))
  throw Error(
    "Usage: node backend/set-user-role.mjs EXISTING_USERNAME student|reviewer|admin",
  );
put("user", { ...u, role });
