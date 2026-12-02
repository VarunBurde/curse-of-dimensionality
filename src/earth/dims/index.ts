import { BASE_RULE, type Dim, type Rule } from './Rule';
import { rule0D, rule1D, rule2D, rule3D, rule7D, rule8D, rule9D, rule11D } from './rules/stateless';

export type { Dim, Rule, MoveBody, RuleCtx, Relax } from './Rule';
export { BASE_RULE } from './Rule';

// Task 2 replaces the placeholders for 4, 5, 6 and 10.
const ph = (dim: Dim, name: string): Rule => ({ ...BASE_RULE, dim, name, blurb: '', arriveToast: '' });

export const RULES: Rule[] = [
  rule0D, rule1D, rule2D, rule3D, ph(4, 'Hyperspace'), ph(5, 'Time'), ph(6, 'Superposition'),
  rule7D, rule8D, rule9D, ph(10, 'Breath'), rule11D,
];

export function ruleFor(d: Dim): Rule { return RULES[d]; }
