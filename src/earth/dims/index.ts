import type { Dim, Rule } from './Rule';
import { rule4D, rule5D, rule6D, rule10D } from './rules/stateful';
import { rule0D, rule1D, rule2D, rule3D, rule7D, rule8D, rule9D, rule11D } from './rules/stateless';

export type { Dim, Rule, MoveBody, RuleCtx, Relax } from './Rule';
export { BASE_RULE } from './Rule';

export { rule4D, rule5D, rule6D, rule10D };
export { TRAIL_N, resetDimState } from './rules/stateful';
export type { Rule4D, Rule5D, Rule6D, Rule10D } from './rules/stateful';

export const RULES: Rule[] = [
  rule0D, rule1D, rule2D, rule3D, rule4D, rule5D, rule6D,
  rule7D, rule8D, rule9D, rule10D, rule11D,
];

export function ruleFor(d: Dim): Rule { return RULES[d]; }
