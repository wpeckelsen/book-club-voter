import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
let password = process.env.PASSWORD_TO_HASH;

if (!password) {
  const input = createInterface({ input: process.stdin, output: process.stdout });
  const write = input._writeToOutput.bind(input);
  input._writeToOutput = (value) => write(value.includes("Password:") ? value : "*");
  password = await new Promise((resolve) => input.question("Password: ", resolve));
  input.close();
  process.stdout.write("\n");
}
if (!password || password.length > 256) throw new Error("Enter a password between 1 and 256 characters.");
const salt = randomBytes(16).toString("hex");
const derived = await scrypt(password, salt, 64);
console.log(`scrypt$${salt}$${derived.toString("hex")}`);
