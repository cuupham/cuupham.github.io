const REVEALING_CLASS = 'is-revealing';

export class WelcomeGate {
  #visitId = 0;
  #entering = false;

  constructor(welcome, library, scene) {
    this.welcome = welcome;
    this.library = library;
    this.scene = scene;
    this.enterButton = this.welcome.querySelector('.portal-actions [data-enter]');
    this.handTarget = this.welcome.querySelector('.hand-target');
    this.copy = welcome.querySelector('.portal-copy');
    this.fastForward = welcome.querySelector('.portal-fast-forward');
    this.fastForward.addEventListener('click', () => this.#finish());
    // Holding Enter on the invitation must not activate the newly focused button.
    this.fastForward.addEventListener('keydown', event => {
      if (event.repeat && event.key === 'Enter') event.preventDefault();
    });
    [this.enterButton, this.handTarget].forEach(control => {
      control.addEventListener('click', (event) => {
        event.preventDefault();
        this.#enter();
      });
    });
    this.welcome.querySelector('.portal-skip').addEventListener('click', event => {
      // Keep the browser’s open-in-new-tab/window shortcuts for this link.
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.#finish();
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
    const canOpen = this.scene.prepare();
    if (visit !== this.#visitId) return;

    if (canOpen) {
      window.scrollTo(0, 0);
      this.library.inert = true;
      this.library.classList.add(REVEALING_CLASS);
      this.library.hidden = false;
      const crossing = this.scene.open();
      this.copy.inert = true;
      this.fastForward.hidden = false;
      this.fastForward.focus({ preventScroll: true });
      document.addEventListener('keydown', this.#onEscape);
      await crossing;
      if (visit !== this.#visitId) return;
    }

    this.#finish();
  }

  #onEscape = event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    event.preventDefault();
    this.#finish();
  };

  #finish() {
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

  #setEntering(entering) {
    this.#entering = entering;
    this.enterButton.disabled = entering;
    this.handTarget.disabled = entering;
  }

  #resetReveal() {
    document.removeEventListener('keydown', this.#onEscape);
    this.fastForward.hidden = true;
    this.copy.inert = false;
    this.#setEntering(false);
    this.library.inert = false;
    this.library.classList.remove(REVEALING_CLASS);
  }
}
