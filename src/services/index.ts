import type { DemoControls, SecurityCenterService } from "./contracts";
import { createMockServices } from "./mock";
import { sessionSignInStorage, sessionSnapshotStorage } from "./mock/storage";

/**
 * The only place that decides where data comes from.
 *
 * Stage Two replaces the body of `create` with an HTTP client that implements
 * the same `SecurityCenterService`, and leaves `demo` undefined.
 */
interface Services {
  service: SecurityCenterService;
  demo?: DemoControls;
}

let services: Services | undefined;

const create = (): Services =>
  createMockServices({ storage: sessionSnapshotStorage, signInStorage: sessionSignInStorage });

export function getServices(): Services {
  if (typeof window === "undefined") {
    throw new Error("Security data is loaded in the browser. Call getServices from a query or an event handler.");
  }
  return (services ??= create());
}
