import type { DemoControls, SecurityCenterService } from "../contracts";
import { createAnalyticsApi } from "./analytics";
import { MockContext, type MockOptions } from "./context";
import {
  createApplicationsApi,
  createEventsApi,
  createIncidentsApi,
  createReferenceApis,
} from "./records";
import { ResponseEngine } from "./response-engine";
import { createActionsApi, createNetworkApi, createSessionsApi } from "./responses";
import { createDemoControls } from "./scenarios";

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
      applications: createApplicationsApi(ctx),
      events: createEventsApi(ctx),
      analytics: createAnalyticsApi(ctx),
      incidents: createIncidentsApi(ctx),
      sessions: createSessionsApi(ctx, engine),
      network: createNetworkApi(ctx, engine),
      actions: createActionsApi(ctx, engine),
      ...createReferenceApis(ctx),
    },
    demo: createDemoControls(ctx, engine),
  };
}
