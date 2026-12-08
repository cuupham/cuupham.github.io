const REVEALING_CLASS = 'is-revealing';

export class WelcomeGate {
  #visitId = 0;
  #entering = false;

  constructor(welcome, library, scene) {
    this.welcome = welcome;
    this.library = library;
    this.scene = scene;
    this.enterButton = this.welcome.querySelector('.welcome-action [data-enter]');
    this.giftTarget = this.welcome.querySelector('.gift-target');
    [this.enterButton, this.giftTarget].forEach(control => {
      control.addEventListener('click', (event) => {
        event.preventDefault();
        this.#enter();
      });
    });
    this.welcome.querySelector('.welcome-skip').addEventListener('click', event => {
      // Keep the browser’s open-in-new-tab/window shortcuts for this link.
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.dismiss();
      this.library.querySelector('h1').focus();
    });
  }

  show() {
    this.#visitId += 1;
    this.library.hidden = true;
    this.#resetReveal();
    this.#assignWelcomeImages();
    this.welcome.hidden = false;
    this.scene.play();
  }

  // Welcome art is fetched only when the gate actually shows (L1-P2-18):
  // a library deep link or a failed module graph never requests the hero
  // images. The <img> tags ship with a 1px transparent data-URI src so
  // html-validate stays green; the real source is assigned here, before
  // the scene starts, so the fetch begins the moment the welcome appears
  // (fetchpriority="high" is kept on the elements).
  #assignWelcomeImages() {
    for (const image of this.welcome.querySelectorAll('img[data-src]')) {
      if (image.getAttribute('src') !== image.dataset.src) image.src = image.dataset.src;
    }
  }

  async #enter() {
    if (this.#entering) return;
    const visit = this.#visitId;
    this.#setEntering(true);
    const canOpen = await this.scene.prepare();
    if (visit !== this.#visitId) return;

    if (canOpen) {
      this.library.inert = true;
      this.library.classList.add(REVEALING_CLASS);
      this.library.hidden = false;
      await this.scene.open((progress, origin) => this.#reveal(progress, origin));
      if (visit !== this.#visitId) return;
    }

    this.dismiss();
    this.library.querySelector('h1').focus();
  }

  dismiss() {
    this.#visitId += 1;
    this.scene.stop();
    this.welcome.hidden = true;
    this.library.hidden = false;
    this.#resetReveal();
  }

  #reveal(progress, origin) {
    const rect = this.library.getBoundingClientRect();
    const x = origin.x - rect.left;
    const y = origin.y - rect.top;
    const distance = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
    this.library.style.clipPath = `circle(${distance * progress}px at ${x}px ${y}px)`;
  }

  #setEntering(entering) {
    this.#entering = entering;
    this.enterButton.disabled = entering;
    this.giftTarget.inert = entering;
  }

  #resetReveal() {
    this.#setEntering(false);
    this.library.inert = false;
    this.library.classList.remove(REVEALING_CLASS);
    this.library.style.removeProperty('clip-path');
  }
}
