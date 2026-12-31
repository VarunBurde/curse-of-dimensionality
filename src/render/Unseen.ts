/** Behind the open world its chamber stands ready but unseen: what it would download waits here until it can be seen. */
const held: (() => void)[] = [];
let unseen = false;

/** Whatever `build` asks for is not fetched yet. */
export function buildUnseen(build: () => void): void {
  unseen = true;
  try {
    build();
  } finally {
    unseen = false;
  }
}
/** Now, or once it can be seen. */
export function whenSeen(fetch: () => void): void {
  if (unseen) held.push(fetch);
  else fetch();
}
/** Called with every frame that shows a chamber. */
export function seen(): void {
  if (held.length) for (const fetch of held.splice(0)) fetch();
}
