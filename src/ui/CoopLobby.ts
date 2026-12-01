import { CoopPlayer, inviteLink } from '../net/CoopSession';

/** The co-op lobby: pick a name, create or join a room, invite friends, start together. */
export class CoopLobby {
  private root = document.getElementById('coop-modal')!;
  private nameInput = document.getElementById('coop-name') as HTMLInputElement;
  private codeInput = document.getElementById('coop-code') as HTMLInputElement;
  private startSection = document.getElementById('coop-start')!;
  private roomSection = document.getElementById('coop-room')!;
  private roomCodeEl = document.getElementById('coop-room-code')!;
  private linkInput = document.getElementById('coop-link') as HTMLInputElement;
  private whatsapp = document.getElementById('coop-whatsapp') as HTMLAnchorElement;
  private playersEl = document.getElementById('coop-players')!;
  private statusEl = document.getElementById('coop-status')!;
  private beginBtn = document.getElementById('btn-coop-begin')!;
  private chip = document.getElementById('coop-chip')!;

  constructor(handlers: {
    onHost: (name: string) => void;
    onJoin: (code: string, name: string) => void;
    onBegin: () => void;
    onLeave: () => void;
  }) {
    this.nameInput.value = this.loadName();
    document.getElementById('btn-coop')?.addEventListener('click', () => this.open());
    document.getElementById('btn-coop-close')?.addEventListener('click', () => this.close());
    document.getElementById('btn-coop-host')?.addEventListener('click', () => handlers.onHost(this.name()));
    document.getElementById('btn-coop-join')?.addEventListener('click', () => {
      if (this.codeInput.value.trim()) handlers.onJoin(this.codeInput.value, this.name());
    });
    this.beginBtn.addEventListener('click', () => handlers.onBegin());
    document.getElementById('btn-coop-leave')?.addEventListener('click', () => handlers.onLeave());
    document.getElementById('btn-coop-copy')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(this.linkInput.value).then(
        () => this.setStatus('Invite link copied: send it to up to 2 friends.'),
        () => {
          this.linkInput.select();
          this.setStatus('Select the link above and copy it.');
        }
      );
    });
  }

  open(prefillCode?: string): void {
    if (prefillCode) this.codeInput.value = prefillCode;
    this.beginBtn.textContent = 'START THE JOURNEY';
    this.root.classList.remove('hidden');
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  /** "START THE JOURNEY" from the title, "PLAY THIS DIMENSION TOGETHER" mid-game. */
  setBeginLabel(text: string): void {
    this.beginBtn.textContent = text;
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  showRoom(code: string, isHost: boolean): void {
    this.startSection.classList.add('hidden');
    this.roomSection.classList.remove('hidden');
    this.roomCodeEl.textContent = code;
    const link = inviteLink(code);
    this.linkInput.value = link;
    this.whatsapp.href = `https://wa.me/?text=${encodeURIComponent(`Come climb the dimensions with me! ${link}`)}`;
    this.beginBtn.classList.toggle('hidden', !isHost);
    this.setStatus(isHost ? 'Waiting for friends… you can also start now and they can join any time.' : 'Connecting to the room…');
  }

  showStart(): void {
    this.startSection.classList.remove('hidden');
    this.roomSection.classList.add('hidden');
    this.setStatus('');
  }

  setStatus(text: string): void {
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
        label.textContent = `${p.name}${p.id === 'self' ? ' (you)' : ''}${p.isHost ? ' · host' : ''}`;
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
    const parts = players.map(
      (p) =>
        `<span><span class="dot" style="background:${p.color}"></span>${escapeHtml(p.name)}${
          jobTitles?.get(p.id) ? ` <i>${escapeHtml(jobTitles.get(p.id)!)}</i>` : ''
        }${p.ready >= 0 && p.ready === p.stage ? ' ✓' : ''}${
          p.id !== 'self' && p.rtt > 0 ? ` <small class="${p.rtt > 400 ? 'ping-bad' : ''}">${Math.round(p.rtt)}ms</small>` : ''
        }</span>`
    );
    this.chip.innerHTML = `CO-OP · ${escapeHtml(roomCode)} · ${parts.join(' ')}`;
  }

  private name(): string {
    const n = this.nameInput.value.trim().slice(0, 16) || 'Player';
    try {
      localStorage.setItem('curse-of-dimensionality.name', n);
    } catch {
      // storage unavailable
    }
    return n;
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
