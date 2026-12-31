import { CoopPlayer, inviteLink, normaliseRoomCode } from '../net/CoopSession';
import { getBrowserStorage } from '../core/ProgressStore';
import { choices } from '../core/world/Kept';

const INVITE = 'Come play Ajita with me! We can explore the open world or climb the dimensions together.';

/** The co-op lobby: pick a name, create or join a room, invite friends, start together. */
export class CoopLobby {
  private root = document.getElementById('coop-modal')!;
  private nameInput = document.getElementById('coop-name') as HTMLInputElement;
  private codeInput = document.getElementById('coop-code') as HTMLInputElement;
  private joinBtn = document.getElementById('btn-coop-join')!;
  private startSection = document.getElementById('coop-start')!;
  private inviteSection = document.getElementById('coop-invite')!;
  private inviteCodeEl = document.getElementById('coop-invite-code')!;
  private roomSection = document.getElementById('coop-room')!;
  private roomCodeEl = document.getElementById('coop-room-code')!;
  private linkInput = document.getElementById('coop-link') as HTMLInputElement;
  private whatsapp = document.getElementById('coop-whatsapp') as HTMLAnchorElement;
  private playersEl = document.getElementById('coop-players')!;
  private statusEl = document.getElementById('coop-status')!;
  private beginBtn = document.getElementById('btn-coop-begin')!;
  private worldPick = document.getElementById('coop-world') as HTMLSelectElement;
  private chip = document.getElementById('coop-chip')!;
  private roomButton = document.getElementById('btn-invite')!;

  constructor(private readonly handlers: {
    onHost: (name: string) => void;
    onJoin: (code: string, name: string) => void;
    onBegin: () => void;
    onLeave: () => void;
  }) {
    this.nameInput.value = this.loadName();
    document.getElementById('btn-coop')?.addEventListener('click', () => this.open());
    document.getElementById('btn-coop-close')?.addEventListener('click', () => this.close());
    document.getElementById('btn-coop-host')?.addEventListener('click', () => handlers.onHost(this.name()));
    this.joinBtn.addEventListener('click', () => this.join());
    this.codeInput.addEventListener('input', () => (this.joinBtn.textContent = 'Join'));
    document.getElementById('btn-coop-join-invite')?.addEventListener('click', () => this.join());
    document.getElementById('btn-coop-own-room')?.addEventListener('click', () => this.showStart());
    // ENTER joins (the room code box, or your name when you came from an invite)
    this.codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.join();
    });
    this.nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !this.inviteSection.classList.contains('hidden')) this.join();
    });
    this.beginBtn.addEventListener('click', () => handlers.onBegin());
    document.getElementById('btn-coop-leave')?.addEventListener('click', () => handlers.onLeave());
    document.getElementById('btn-coop-copy')?.addEventListener('click', () => this.copyLink());
    const share = document.getElementById('btn-coop-share');
    share?.classList.toggle('hidden', !('share' in navigator));
    share?.addEventListener('click', async () => {
      try {
        await navigator.share({ text: INVITE, url: this.linkInput.value });
      } catch (err) {
        // (closing the share sheet is no error)
        if ((err as Error).name !== 'AbortError') await this.copyLink();
      }
    });
  }

  private async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.linkInput.value);
      this.setStatus('Invite link copied. Send it to up to two friends.');
    } catch {
      this.linkInput.select();
      this.setStatus('Copy the selected link to invite your friends.');
    }
  }

  open(prefillCode?: string): void {
    if (prefillCode) this.codeInput.value = prefillCode;
    this.setBeginLabel(false);
    this.offerWorlds();
    this.root.classList.remove('hidden');
    this.root.scrollTop = 0;
  }

  /**
   * Opened from an invite link: the only big button joins the friend's room. Someone who has
   * played before (their name is remembered) is taken straight in.
   */
  openInvite(code: string): void {
    this.open(code);
    if (!code) {
      this.showStart('This invite is incomplete. Ask your friend for a fresh link or room code.');
      return;
    }
    this.startSection.classList.add('hidden');
    this.roomSection.classList.add('hidden');
    this.inviteSection.classList.remove('hidden');
    this.inviteCodeEl.textContent = code;
    if (this.loadName()) this.join();
    else this.nameInput.focus();
  }

  private join(): void {
    const code = normaliseRoomCode(this.codeInput.value);
    if (!code) {
      this.setStatus('Paste the invite link or enter the room code, like LOTUS-4821.', true);
      this.codeInput.setAttribute('aria-invalid', 'true');
      this.codeInput.focus();
      return;
    }
    this.codeInput.value = code;
    this.codeInput.removeAttribute('aria-invalid');
    this.handlers.onJoin(code, this.name());
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  /** The open world picked for this room: your own (0), one kept from before, or a new one (−1). */
  get world(): number {
    return Number(this.worldPick.value) || 0;
  }
  private offerWorlds(): void {
    const { list, last } = choices(getBrowserStorage());
    this.worldPick.replaceChildren(...list.map(({ id, label }) => new Option(label, String(id), false, id === last)));
  }

  /** One golden button: the open world from the title, this very dimension in the middle of a journey. Out in the open
   * world already, friends come to you: nothing else to start. */
  setBeginLabel(playing: boolean, outside = false): void {
    playing &&= !outside;
    this.root.classList.toggle('outside', outside);
    document.getElementById('btn-coop-world')!.textContent = outside ? 'Back to the world' : 'Open world together';
    this.beginBtn.textContent = playing ? 'Play this dimension together' : 'Start the Journey';
    for (const [b, first] of [[this.beginBtn, playing], [document.getElementById('btn-coop-world')!, !playing]] as const) {
      b.classList.toggle('btn-primary', first);
      b.classList.toggle('btn-ghost', !first);
    }
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  showRoom(code: string, isHost: boolean): void {
    this.root.scrollTop = 0;
    this.nameInput.readOnly = true;
    this.roomButton.textContent = 'ROOM';
    this.roomButton.title = 'See players, invite a friend or leave the room';
    this.startSection.classList.add('hidden');
    this.inviteSection.classList.add('hidden');
    this.roomSection.classList.remove('hidden');
    this.roomCodeEl.textContent = code;
    const link = inviteLink(code);
    this.linkInput.value = link;
    this.whatsapp.href = `https://wa.me/?text=${encodeURIComponent(`${INVITE} ${link}`)}`;
    this.beginBtn.classList.toggle('hidden', !isHost);
    document.getElementById('btn-coop-world')?.classList.toggle('hidden', !isHost);
    this.worldPick.parentElement!.classList.toggle('hidden', !isHost);
    // (the button that was pressed is gone now)
    document.getElementById('btn-coop-copy')?.focus();
    this.setStatus(isHost ? 'Waiting for friends… you can also start now and they can join any time.' : 'Connecting to the room…');
  }

  /** `lost`: the code of a room to offer again. */
  showStart(message = '', lost = ''): void {
    if (lost) this.codeInput.value = lost;
    this.joinBtn.textContent = lost ? 'Rejoin' : 'Join';
    this.nameInput.readOnly = false;
    this.roomButton.textContent = '+ FRIENDS';
    this.roomButton.title = 'Invite up to two friends';
    this.startSection.classList.remove('hidden');
    this.inviteSection.classList.add('hidden');
    this.roomSection.classList.add('hidden');
    this.setStatus(message, !!message);
  }

  setStatus(text: string, error = false): void {
    this.statusEl.classList.toggle('error', error);
    this.statusEl.textContent = text;
  }

  renderPlayers(players: CoopPlayer[], roomCode: string | null, jobTitles?: Map<string, string>): void {
    this.playersEl.replaceChildren(
      ...players.map((p) => {
        const li = document.createElement('li');
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = p.color;
        const label = document.createElement('span');
        const job = jobTitles?.get(p.id);
        label.textContent = `${p.name}${p.id === 'self' ? ' (you)' : ''}${p.isHost ? ' · host' : ''}${job ? ' · ' + job : ''}`;
        li.append(dot, label);
        return li;
      })
    );
    // In-game chip
    if (!roomCode) {
      this.chip.classList.add('hidden');
      return;
    }
    this.chip.classList.remove('hidden');
    this.roomButton.textContent = `ROOM · ${players.length}`;
    const parts = players.map(
      (p) =>
        `<span><span class="dot" style="background:${p.color}"></span>${escapeHtml(p.name)}${p.ready >= 0 && p.ready === p.stage ? ' ✓' : ''}${
          p.id !== 'self' && p.rtt > 0 ? ` <small class="${p.rtt > 400 ? 'ping-bad' : ''}">${Math.round(p.rtt)}ms</small>` : ''
        }</span>`
    );
    this.chip.innerHTML = parts.join(' ');
  }

  name(): string {
    const n = this.nameInput.value.trim().slice(0, 16) || 'Player';
    try {
      localStorage.setItem('curse-of-dimensionality.name', n);
    } catch {
      // storage unavailable
    }
    return n;
  }

  /** The name you play under, or nothing if you never gave one. */
  knownAs(): string {
    const n = this.loadName();
    return n === 'Player' ? '' : n;
  }

  private loadName(): string {
    try {
      return localStorage.getItem('curse-of-dimensionality.name') ?? '';
    } catch {
      return '';
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
