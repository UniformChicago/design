import { mountInquiries } from "/_uniform/forms/client.mjs";
const dispose = mountInquiries();
addEventListener("pagehide", (event) => {
  if (!event.persisted) dispose();
});
