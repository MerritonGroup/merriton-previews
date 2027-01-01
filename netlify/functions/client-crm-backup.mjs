// Every night: copy each client CRM's data, and keep 30 days of copies.
import { backupAll } from "../lib/client-crm.mjs";
export default async () => { console.log("client crm backups", await backupAll()); };
export const config = { schedule: "20 9 * * *" };
