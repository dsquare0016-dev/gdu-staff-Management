import { createClient } from "@insforge/sdk";

const client = createClient({
  baseUrl:
    import.meta.env?.VITE_INSFORGE_URL ||
    process.env.VITE_INSFORGE_URL ||
    "https://4id29p5k.us-east.insforge.app",
  anonKey:
    import.meta.env?.VITE_INSFORGE_ANON_KEY ||
    process.env.VITE_INSFORGE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

export default client;
