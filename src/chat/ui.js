/**
 * 聊天界面:气泡日志 + 输入框。
 */
export class ChatUI {
  constructor({ onSubmit }) {
    this.log = document.getElementById('chatLog');
    this.input = document.getElementById('chatInput');
    this.sendBtn = document.getElementById('sendBtn');
    this._onSubmit = onSubmit;
    this._busy = false;

    this.sendBtn.addEventListener('click', () => this._submit());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._submit();
    });
  }

  enable() {
    this.input.disabled = false;
    this.sendBtn.disabled = false;
    this.input.focus();
  }

  setStatus(text) {
    document.getElementById('status').textContent = text;
  }

  updateStatus(brain, speaker) {
    const llm = brain.apiReady ? 'LLM已连接' : '演示模式(未配置Key)';
    this.setStatus(`${llm} · ${speaker.label}`);
  }

  // 渲染歌单按钮(activeId 高亮当前曲目)
  renderSongList(playlist, activeId, onPick) {
    const wrap = document.getElementById('songList');
    wrap.innerHTML = '';
    for (const song of playlist) {
      const chip = document.createElement('button');
      chip.className = 'song-chip' + (song.id === activeId ? ' active' : '');
      chip.textContent = '♪ ' + song.name;
      chip.title = song.name;
      chip.addEventListener('click', () => onPick(song));
      wrap.appendChild(chip);
    }
    wrap.classList.add('show');
    document.getElementById('speedCtl').classList.add('show');
  }

  // 按 id 高亮当前曲目(与 renderSongList 顺序对应)
  highlightSong(playlist, id) {
    const chips = document.querySelectorAll('.song-chip');
    chips.forEach((chip, i) => chip.classList.toggle('active', playlist[i]?.id === id));
  }

  setSongListBusy(busy) {
    document.querySelectorAll('.song-chip').forEach(el => el.disabled = busy);
  }

  toast(text, duration = 3500) {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  addUser(text) {
    this._bubble(text, 'user');
  }

  addMiku(text) {
    this._bubble(text, 'miku');
  }

  showTyping() {
    const el = document.createElement('div');
    el.className = 'bubble typing';
    el.id = 'typing';
    el.textContent = 'Miku 正在思考…';
    this.log.appendChild(el);
    this.log.scrollTop = this.log.scrollHeight;
  }

  hideTyping() {
    document.getElementById('typing')?.remove();
  }

  _bubble(text, who) {
    const el = document.createElement('div');
    el.className = `bubble ${who}`;
    el.textContent = text;
    this.log.appendChild(el);
    // 最多保留 30 条
    while (this.log.children.length > 30) this.log.firstChild.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }

  async _submit() {
    const text = this.input.value.trim();
    if (!text || this._busy) return;
    this._busy = true;
    this.input.value = '';
    this.sendBtn.disabled = true;
    this.addUser(text);
    this.showTyping();
    try {
      await this._onSubmit(text);
    } finally {
      this.hideTyping();
      this._busy = false;
      this.sendBtn.disabled = false;
      this.input.focus();
    }
  }
}
