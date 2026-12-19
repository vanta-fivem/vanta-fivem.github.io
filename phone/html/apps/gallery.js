registerPhoneApp('gallery', {
  icon: 'photos',
  async render(root) {
    let images = [];
    let gridScroll = 0;   // where the grid was left, to come back to it

    root.innerHTML = `
      <div class="ios-app gallery-app">
        <div class="ios-large-title">
          <span>${t('app.gallery')}</span>
          <button id="galleryAdd" class="ios-btn import-btn">${t('gallery.import')}</button>
        </div>
        <p id="galleryPasteStatus" class="import-status" role="status" aria-live="polite"></p>
        <div id="galleryBody"></div>
        <div id="galleryPanel"></div>
      </div>
    `;

    const app = root.querySelector('.gallery-app');
    const body = root.querySelector('#galleryBody');
    const panel = root.querySelector('#galleryPanel');

    // The list first, a few bytes a photo, then the thumbnails six at a time
    // (main/07-photos.js): the grid is there at once and fills as they land.
    // stay: a photo's page is open and stays (a delete from it).
    async function refresh(stay = false) {
      images = await listGalleryPhotos();
      if (!stay) showGrid();
    }

    // The grid, or back to it from a photo (apps/gallery-photo.js).
    function showGrid(direction) {
      if (ctx.leavePhoto) ctx.leavePhoto();
      app.classList.remove('is-photo');
      renderGrid(direction);
      if (direction === 'back') appContent.scrollTop = gridScroll;
    }

    function renderGrid(direction) {
      const cells = new Map();
      const view = renderView(body, (view) => {
        if (!images.length && !GallerySaves.size) {
          view.innerHTML = `
            <div class="ios-empty tall">
              <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-gallery"></use></svg>
              <strong>${t('photo.none')}</strong>
              <span>${t('gallery.emptyHint')}</span>
            </div>
          `;
          return;
        }

        view.innerHTML = `
          <div class="photo-count">${tn('gallery.count', images.length)}</div>
          <div class="photo-grid"></div>
        `;

        const grid = view.querySelector('.photo-grid');
        // A photo still on its way (the camera, an import): a waiting square
        // first, where it will be.
        for (let i = 0; i < GallerySaves.size; i++) {
          const waiting = document.createElement('div');
          waiting.className = 'photo-cell is-loading';
          grid.appendChild(waiting);
        }
        images.forEach((img, index) => {
          const cell = document.createElement('button');
          cell.className = 'photo-cell is-loading';
          cell.setAttribute('aria-label', t('photo.cell', { n: index + 1 }));
          // Opens even before its thumbnail: the page fetches the original.
          cell.onclick = () => {
            gridScroll = appContent.scrollTop;
            ctx.showPhoto(index, 'forward');
          };
          grid.appendChild(cell);
          cells.set(img.id, cell);
        });
      }, direction);

      // Stops once this grid is gone - Photos closed, a photo opened, or drawn
      // again after a delete or an import.
      loadGalleryThumbs(images.map(img => img.id), (id, thumb) => {
        const cell = cells.get(id);
        cell.classList.remove('is-loading');
        if (thumb) cell.style.backgroundImage = `url('${thumb}')`;
      }, () => view.isConnected);
    }

    // A photo's own page: apps/gallery-photo.js.
    const ctx = { app, body, panel, images: () => images, showGrid, refresh };
    galleryPhotoPage(ctx);

    // Straight into Photos, no sheet: an image or a link pasted anywhere in
    // the app. The page has the keyboard alongside the game while the phone is
    // open, so Ctrl+V reaches it with no field focused (checked in game). The
    // importing itself is main/10-image-import.js.
    const pasteStatus = root.querySelector('#galleryPasteStatus');
    let importing = false;

    function showPaste(text, kind = '') {
      pasteStatus.textContent = text;
      pasteStatus.className = `import-status${kind ? ` is-${kind}` : ''}`;
    }

    async function importDirect(getImage) {
      if (importing) return;
      importing = true;
      showPaste(t('import.busy'), 'busy');
      try {
        await saveImportedImage(await getImage());
        showPaste('');
        push(t('app.gallery'), t('gallery.imported'));
        await refresh();
      } catch (err) {
        showPaste(err && err.message ? err.message : t('import.failed'), 'error');
      } finally {
        importing = false;
      }
    }

    function onPaste(event) {
      // The Importer sheet handles its own pastes; other fields keep theirs.
      if (panel.querySelector('.import-sheet')) return;
      const target = event.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const data = event.clipboardData;
      const item = [...((data && data.items) || [])].find(entry => entry.kind === 'file' && IMPORT_TYPES.includes(entry.type));
      if (item) {
        event.preventDefault();
        importDirect(() => readImageFile(item.getAsFile()));
        return;
      }
      const text = data ? data.getData('text').trim() : '';
      if (/^(https?:\/\/|data:image\/)/i.test(text)) {
        event.preventDefault();
        importDirect(() => fetchImageLink(text));
      }
    }
    document.addEventListener('paste', onPaste);

    // A photo that was still on its way when Photos opened has landed: the
    // grid again (a photo's page open stays).
    function onSaved() {
      refresh(app.classList.contains('is-photo'));
    }
    window.addEventListener('phone:gallery-saved', onSaved);
    onAppTeardown(() => {
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('phone:gallery-saved', onSaved);
    });

    // A file, a pasted image or a link, through the sheet.
    root.querySelector('#galleryAdd').onclick = () => openImportSheet(panel, {
      onSaved: async () => {
        push(t('app.gallery'), t('gallery.imported'));
        await refresh();
      }
    });
    await refresh();
  }
});
