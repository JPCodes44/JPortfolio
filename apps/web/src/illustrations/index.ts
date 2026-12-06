import type { ComponentType } from "react";
import { CoatingChart } from "./CoatingChart";
import { FlowScene } from "./FlowScene";
import { Handwriting } from "./Handwriting";
import { LaserScope } from "./LaserScope";
import { LeadPipeline } from "./LeadPipeline";
import { PulseWave } from "./PulseWave";
import { RespMonitor } from "./RespMonitor";
import { RouteMap } from "./RouteMap";
import { TurbineMeter } from "./TurbineMeter";

/** Every illustration by id. Each renders one <svg viewBox="0 0 640 400"> (plus optional canvas/div siblings). */
export const illustrations = {
  flowScene: FlowScene,
  respMonitor: RespMonitor,
  coatingChart: CoatingChart,
  turbineMeter: TurbineMeter,
  leadPipeline: LeadPipeline,
  laserScope: LaserScope,
  routeMap: RouteMap,
  pulseWave: PulseWave,
  handwriting: Handwriting,
} satisfies Record<string, ComponentType>;

export type IllustrationId = keyof typeof illustrations;
