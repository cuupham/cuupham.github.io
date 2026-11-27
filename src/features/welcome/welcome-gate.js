export class WelcomeGate {
  #visit = 0;
  #entering = false;

  constructor(welcome, library, scene) {
    this.welcome = welcome;
    this.library = library;
    this.scene = scene;
    this.controls = this.welcome.querySelectorAll('[data-enter]');
    this.controls.forEach(control => {
      control.addEventListener('click', () => this.#enter());
    });
  }

  show() {
    this.#visit += 1;
    this.#entering = false;
    this.library.hidden = true;
    this.#resetReveal();
    this.welcome.hidden = false;
    this.scene.play();
  }

  async #enter() {
    if (this.#entering) return;
    this.#entering = true;
    const visit = this.#visit;
    this.controls.forEach(control => { control.disabled = true; });
    const canOpen = await this.scene.prepare();
    if (visit !== this.#visit) return;

    if (canOpen) {
      this.welcome.classList.add('is-opening');
      this.library.inert = true;
      this.library.classList.add('is-revealing');
      this.library.hidden = false;
      await this.scene.open((progress, origin) => this.#reveal(progress, origin));
      if (visit !== this.#visit) return;
    }

    this.scene.stop();
    this.welcome.hidden = true;
    this.library.hidden = false;
    this.#resetReveal();
    this.library.querySelector('h1').focus();
  }

  #reveal(progress, origin) {
    const rect = this.library.getBoundingClientRect();
    const x = origin.x - rect.left;
    const y = origin.y - rect.top;
    const distance = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
    this.library.style.clipPath = `circle(${distance * progress}px at ${x}px ${y}px)`;
  }

  #resetReveal() {
    this.controls.forEach(control => { control.disabled = false; });
    this.welcome.classList.remove('is-opening');
    this.library.inert = false;
    this.library.classList.remove('is-revealing');
    this.library.style.removeProperty('clip-path');
  }
}
