/**
 * @name export.js
 * @version 0.1.5
 * @updated 2023-12-09-Saturday
 * @url https://github.com/lencx/ChatGPT/tree/main/scripts/export.js
 */

async function exportInit() {
  const SELECTOR = 'main div.group';
  const USER_INPUT_SELECTOR =
    'div.div.relative.flex.w-\\[calc\\(100\\%-50px\\)\\].flex-col.gizmo\\:w-full.lg\\:w-\\[calc\\(100\\%-115px\\)\\].gizmo\\:text-gizmo-gray-600.gizmo\\:dark\\:text-gray-300';

  function processNode(node, replaceInUserInput = false) {
    let j = node.cloneNode(true);
    if (/dark\:bg-gray-800/.test(node.getAttribute('class'))) {
      j.innerHTML = `<blockquote>${node.innerHTML}</blockquote>`;
    }

    if (replaceInUserInput) {
      const userInputBlocks = j.querySelectorAll(USER_INPUT_SELECTOR);
      userInputBlocks.forEach((block) => {
        //For quicker testing use js fiddle: https://jsfiddle.net/xtraeme/x34ao9jp/13/
        block.innerHTML = block.innerHTML
          .replace(/&nbsp;|\u00A0/g, ' ') //Replace =C2=A0 (nbsp non-breaking space) /w breaking-space
          .replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;') // Replace tab with 4 non-breaking spaces
          .replace(/^ +/gm, function (match) {
            return '&nbsp;'.repeat(match.length);
          }) //Add =C2=A0
          .replace(/\n/g, '<br/>');
      });
    }

    return j.innerHTML;
  }

  async function exportMarkdown() {
    const allBlocks = document.querySelectorAll(SELECTOR);
    const nodes = Array.from(allBlocks);

    //<code> blocks with leading spaces mess up ExportMD markdown conversion. ex/
    // <code ...>     import package
    //becomes (spaces are moved to the front of the ''' line)):
    //      '''Python import package
    //so we remove whitespace after <code> tags and add <br/> and/or \n
    allBlocks.forEach((block) => {
      block.innerHTML = block.innerHTML.replace(/(<code[^>]*>)\s*/g, '$1<br\\/>\n'); // Add \n or <br/> after opening code tag
    });

    const updatedContent = nodes.map((i) => processNode(i, true)).join('');
    const data = ExportMD.turndown(updatedContent);

    //! --------------- Check if file already exists -------------- */
    let { id, filename } = getFileName();
    let filePath = `notes/${id}.md`;

    // Debug: Log the initial file path
    console.log(`Initial file path: ${filePath}`);
    console.log(`Initial file name: ${filename}`);
    console.log(`Initial file id: ${id}`);

    // Check if the file already exists
    const exists = await invoke('file_exists', { name: filePath });
    // const exists = await invoke("file_exists", { path: filePath });

    // Debug: Log the result of the file existence check
    console.log(`File exists: ${exists}`);

    if (exists) {
      // Generate a new filename (e.g., append a timestamp or a counter)
      const UUID = window.crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
      console.log(`File already exists. Appending UUID: ${UUID}`);
      filename = `${filename}_${UUID}`;
      id = `${id}_${UUID}`;
      filePath = `notes/${id}.md`;

      // Debug: Log the new file path
      console.log(`New file path: ${filePath}`);
    }

    // TODO - Check if file exists before saving

    try {
      await invoke('save_file', { name: filePath, content: data });
      await invoke('download_list', { pathname: 'chat.notes.json', filename, id, dir: 'notes' });
    } catch (err) {
      console.error('Error:', err);
    }
  }

  class Elements {
    constructor() {
      this.init();
    }
    init() {
      this.spacer = document.querySelector("main div[class*='h-'].flex-shrink-0");
      this.thread = document.querySelector(
        "[class*='react-scroll-to-bottom']>[class*='react-scroll-to-bottom']>div",
      );

      // fix: old chat https://github.com/lencx/ChatGPT/issues/185
      if (!this.thread) {
        this.thread = document.querySelector('main .overflow-y-auto');
      }

      // h-full overflow-y-auto
      this.positionForm = document.querySelector('form').parentNode;
      this.scroller = Array.from(document.querySelectorAll('[class*="react-scroll-to"]')).filter(
        (el) => el.classList.contains('h-full'),
      )[0];

      // fix: old chat
      if (!this.scroller) {
        this.scroller = document.querySelector('main .overflow-y-auto');
      }

      this.hiddens = Array.from(document.querySelectorAll('.overflow-hidden'));
      this.images = Array.from(document.querySelectorAll('img[srcset]'));
      this.chatImages = Array.from(document.querySelectorAll('main img[src]'));
    }
    async fixLocation() {
      this.hiddens.forEach((el) => {
        el.classList.remove('overflow-hidden');
      });
      this.spacer.style.display = 'none';
      this.thread.style.maxWidth = '960px';
      this.thread.style.marginInline = 'auto';
      this.positionForm.style.display = 'none';
      this.scroller.classList.remove('h-full');
      this.scroller.style.minHeight = '100vh';
      this.images.forEach((img) => {
        const srcset = img.getAttribute('srcset');
        img.setAttribute('srcset_old', srcset);
        img.setAttribute('srcset', '');
      });

      const chatImagePromises = this.chatImages.map(async (img) => {
        const src = img.getAttribute('src');
        if (!/^http/.test(src)) return;
        if (['fileserviceuploadsperm.blob.core.windows.net'].includes(new URL(src)?.host)) return;
        const data = await invoke('fetch_image', { url: src });
        const blob = new Blob([new Uint8Array(data)], { type: 'image/png' });
        img.src = URL.createObjectURL(blob);
      });
      await Promise.all(chatImagePromises);
      document.body.style.lineHeight = '0.5';
    }
    async restoreLocation() {
      this.hiddens.forEach((el) => {
        el.classList.add('overflow-hidden');
      });
      this.spacer.style.display = null;
      this.thread.style.maxWidth = null;
      this.thread.style.marginInline = null;
      this.positionForm.style.display = null;
      this.scroller.classList.add('h-full');
      this.scroller.style.minHeight = null;
    }
  }

  function btnInit() {
    const intervalId = setInterval(function () {
      const navActionArea = document.querySelector('nav .flex.flex-col.pt-2');
      const addArea = document.querySelector('#chatgpt-nav-action-area');
      if (!navActionArea || addArea) return;
      const cloneNode = document.createElement('div');
      cloneNode.id = 'chatgpt-nav-action-area';
      cloneNode.classList = `${navActionArea.className} border-b border-white/20 mb-2 pb-2`;
      cloneNode.style.flexDirection = 'row'; // Override flex-direction
      cloneNode.appendChild(addBtn('md'));
      cloneNode.appendChild(addBtn('refresh'));
      navActionArea.parentNode.insertBefore(cloneNode, navActionArea);
      clearInterval(intervalId);

      function debounce(func, wait) {
        let timeout;
        return function () {
          const context = this;
          const args = arguments;
          clearTimeout(timeout);
          timeout = setTimeout(() => {
            func.apply(context, args);
          }, wait);
        };
      }
      const target = document.querySelector('nav');
      const debouncedFunction = debounce(function () {
        btnInit();
      }, 300);
      const observer = new MutationObserver(debouncedFunction);
      const config = { attributes: true, childList: true, characterData: true, subtree: true };
      observer.observe(target, config);
    }, 1000);
  }

  function addBtn(type) {
    const btn = document.createElement('button');
    btn.className = `btn dark:text-gray-500 hover:dark:text-gray-300`;
    btn.title = {
      md: 'Export Markdown',
      refresh: 'Refresh the Page',
    }[type];
    btn.innerHTML = setIcon(type);
    btn.onclick = () => {
      const content = document.querySelector('main .group');
      if (!content && type !== 'refresh') {
        alert('Please open a thread first.');
        return;
      }
      switch (type) {
        case 'md':
          exportMarkdown();
          break;
        case 'refresh':
          window.location.reload();
          break;
        default:
          break;
      }
    };
    return btn;
  }

  function setIcon(type) {
    return {
      md: `<svg class="chatappico md" viewBox="0 0 1024 1024"><path d="M128 128h768a42.666667 42.666667 0 0 1 42.666667 42.666667v682.666666a42.666667 42.666667 0 0 1-42.666667 42.666667H128a42.666667 42.666667 0 0 1-42.666667-42.666667V170.666667a42.666667 42.666667 0 0 1 42.666667-42.666667z m170.666667 533.333333v-170.666666l85.333333 85.333333 85.333333-85.333333v170.666666h85.333334v-298.666666h-85.333334l-85.333333 85.333333-85.333333-85.333333H213.333333v298.666666h85.333334z m469.333333-128v-170.666666h-85.333333v170.666666h-85.333334l128 128 128-128h-85.333333z" fill="currentColor"></path></svg>`,
      refresh: `<svg class="chatappico refresh" viewBox="0 0 1024 1024"><path d="M512 63.5C264.3 63.5 63.5 264.3 63.5 512S264.3 960.5 512 960.5 960.5 759.7 960.5 512 759.7 63.5 512 63.5zM198 509.6h87.6c0-136.3 102.3-243.4 233.7-238.5 43.8 0 82.8 14.6 121.7 34.1L597.2 349c-24.4-9.8-53.6-19.5-82.8-19.5-92.5 0-170.4 77.9-170.4 180.1h87.6L314.8 631.3 198 509.6z m540.3-0.1c0 131.4-102.2 243.4-228.8 243.4-43.8 0-82.8-19.4-121.7-38.9l43.8-43.8c24.4 9.8 53.6 19.5 82.8 19.5 92.5 0 170.4-77.9 170.4-180.1h-92.5l116.9-121.7L826 509.5h-87.7z" fill="currentColor"></path></svg>`,
    }[type];
  }

  function formatDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const dateString = `${year}-${month}-${day}`; // e.g. "2021-09-10"
    return dateString;
  }

  function getGptModel() {
    // Get the model type element
    const modelTypeElement = document.querySelector('.sticky.top-0 [type="button"]');

    // Get the model type
    const modelType = modelTypeElement?.textContent;

    const gptModel = {
      isCustomGPT: false,
      model: modelType, // "ChatGPT 4" | "ChatGPT 3.5" | "My custom GPT"
    };

    // If model is not "ChatGPT 4" or "ChatGPT 3.5", then it is a custom model
    if (modelType !== 'ChatGPT 4' && modelType !== 'ChatGPT 3.5') {
      gptModel.isCustomGPT = true;
    }

    return gptModel;
  }

  function generateFileName() {
    const dateString = formatDateTime(); // e.g. "2021-09-10"
    const gptModel = getGptModel();

    // Get the page title and date for the file name.
    let pageTitle = document.title;

    // If the model is a custom model, then the `document.title` will only show the model's name
    // e.g. "My custom GPT"
    // In this case, we have to get the title from the selected conversation instead
    // TODO - If Custom GPT, get the title from the selected conversation
    const selectedConversation = document.querySelector('.bg-token-surface-primary');
    if (gptModel.isCustomGPT && selectedConversation) {
      pageTitle = selectedConversation.textContent;
    }

    // remove special characters and spaces from the page title
    pageTitle = pageTitle.replace(/[^a-zA-Z0-9-]/g, '-');

    // Make sure page title doesn't start with a dash
    if (pageTitle.startsWith('-')) {
      pageTitle = pageTitle.slice(1);
    }

    // let fileName = `${pageTitle}-${dateString}`;
    let fileName = `${dateString}-${pageTitle}`; // e.g. "2021-09-10-My-Page-Title"

    // Replace any occurrence of one or more dashes with a single dash
    fileName = fileName.replace(/-+/g, '-');

    // Remove any trailing dashes from the file name
    fileName = fileName.replace(/-$/, '');

    return fileName;
  }

  function getFileName() {
    // const name = document.querySelector('nav .overflow-y-auto a.hover\\:bg-gray-800')?.innerText?.trim() || '';
    const name = generateFileName();

    let id;
    if (name && name.length > 1) {
      id = name;
    } else {
      id = window.crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    }

    // const id = window.crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    // clean_name = sanitizeFilename(name);
    return {
      id,
      filename: name ? name : id,
      pathname: 'chat.download.json',
    };
  }

  btnInit();
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  exportInit();
} else {
  document.addEventListener('DOMContentLoaded', exportInit);
}
