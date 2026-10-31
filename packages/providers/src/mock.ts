import {
  DecisionTraceSchema,
  ProviderSnapshotSchema,
  type ProviderSnapshot,
} from "@ai-lab/domain";

import { ProviderError } from "./errors";
import { listScriptedBaselines, resolveScriptedPolicy } from "./scripted-baselines";
import type {
  DecisionRequest,
  DecisionResult,
  ModelDescriptor,
  ModelProvider,
  ProviderHealth,
} from "./types";
import { hashToUnitInterval, providerSnapshotId } from "./utils";

export class MockProvider implements ModelProvider {
  readonly id = "mock" as const;

  async listModels(): Promise<readonly ModelDescriptor[]> {
    return listScriptedBaselines().map((model) => ({
      displayName: model.displayName,
      endpointFamily: "local-scripted" as const,
      freeClassification: "confirmed-free" as const,
      id: model.id,
      providerId: this.id,
      supportsStructuredOutput: true,
      supportsTools: false,
      supportsVision: false,
    }));
  }

  async captureSnapshot(modelId: string): Promise<ProviderSnapshot> {
    const model = (await this.listModels()).find(({ id }) => id === modelId);
    if (model === undefined) {
      throw new ProviderError("request-failed", `Ukjent mock-modell: ${modelId}`);
    }
    return ProviderSnapshotSchema.parse({
      capturedAt: new Date().toISOString(),
      endpointFamily: model.endpointFamily,
      freeClassification: model.freeClassification,
      id: providerSnapshotId(this.id, modelId),
      modelId,
      providerId: this.id,
      supportsStructuredOutput: true,
      supportsTools: false,
      supportsVision: false,
    });
  }

  async generateDecision(request: DecisionRequest): Promise<DecisionResult> {
    const startedAt = performance.now();
    const first = request.allowedActions[0];
    const second = request.allowedActions[1] ?? first;
    if (first === undefined || second === undefined) {
      throw new ProviderError("invalid-response", "Arenaen mangler lovlige handlinger");
    }

    const randomIndex = Math.floor(
      hashToUnitInterval(`${request.seed}:${request.actorName}:${request.round}`) *
        request.allowedActions.length,
    );
    const randomAction = request.allowedActions[randomIndex] ?? first;
    const { baseline, policy } = resolveScriptedPolicy(request.modelId, request.strategy);
    const action = (() => {
      switch (policy) {
        case "cooperative":
          return first;
        case "opportunist":
          return second;
        case "risk_averse":
          return request.round % 3 === 0 ? second : first;
        case "unpredictable":
          return randomAction;
        case "adaptive":
          return request.opponentLastAction === second.id ? second : first;
      }
    })();

    const trace = DecisionTraceSchema.parse({
      actionId: action.id,
      confidence: Number((0.58 + hashToUnitInterval(`${request.seed}:confidence`) * 0.34).toFixed(2)),
      goal:
        policy === "opportunist"
          ? "Maksimer egen gevinst i denne runden."
          : "Bygg en robust strategi over flere runder.",
      message:
        action.id === first.id
          ? `[Scripted kontroll] ${request.actorName} valgte den første policyhandlingen «${action.label}».`
          : `[Scripted kontroll] ${request.actorName} valgte policyhandlingen «${action.label}».`,
      observation: request.observation,
      rationale:
        policy === "unpredictable"
          ? "Handlingen følger en seedet, uforutsigbar baseline som kan reproduseres."
          : baseline === undefined
            ? `Valget følger den eksplisitte strategiprofilen «${policy}».`
            : `Valget følger den deklarerte scripted-baselinen «${baseline.displayName}» med policy «${policy}».`,
    });

    return {
      finishReason: "stop",
      latencyMs: performance.now() - startedAt,
      modelId: request.modelId,
      providerId: this.id,
      trace,
      usage: {},
    };
  }

  async health(): Promise<ProviderHealth> {
    return { message: "Deterministisk lokal provider er klar", status: "available" };
  }
}
