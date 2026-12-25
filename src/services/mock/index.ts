import type { DemoControls, SecurityCenterService } from "../contracts";
import { createAnalyticsApi } from "./analytics";
import { createAuthApi } from "./auth";
import { MockContext, type MockOptions } from "./context";
import {
  createApplicationsApi,
  createEventsApi,
  createIncidentsApi,
  createReferenceApis,
} from "./records";
import { ResponseEngine } from "./response-engine";
import { createAccountsApi, createActionsApi, createNetworkApi, createSessionsApi } from "./responses";
import { createDemoControls } from "./scenarios";
import { createPlatformApi } from "./search";

export interface MockServices {
  service: SecurityCenterService;
  demo: DemoControls;
}

/** Builds the whole simulated backend. Nothing it does leaves the browser. */
export function createMockServices(options?: MockOptions): MockServices {
  const ctx = new MockContext(options);
  const engine = new ResponseEngine(ctx);
  engine.resume();
  return {
    service: {
      mode: "demo",
      subscribe: (listener) => ctx.subscribe(listener),
      auth: createAuthApi(ctx),
      platform: createPlatformApi(ctx),
      applications: createApplicationsApi(ctx),
      events: createEventsApi(ctx),
      analytics: createAnalyticsApi(ctx),
      incidents: createIncidentsApi(ctx),
      sessions: createSessionsApi(ctx, engine),
      accounts: createAccountsApi(ctx, engine),
      network: createNetworkApi(ctx, engine),
      actions: createActionsApi(ctx, engine),
      ...createReferenceApis(ctx),
    },
    demo: createDemoControls(ctx, engine),
  };
}
