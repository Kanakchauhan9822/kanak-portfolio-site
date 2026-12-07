function syncPageHeight() {
 if (window.ScrollTrigger) ScrollTrigger.refresh();
}

for (const panel of document.querySelectorAll('.inline-build')) {
 const buttons = Array.from(document.querySelectorAll('[aria-controls="'+panel.id+'"]'));
 const preview = panel.querySelector('.project-preview');
 const image = preview.querySelector('img');
 const notes = panel.querySelector('.build-notes');
 let wordsReady = false;
 let revealTimer;
 function prepareWords() {
  if (wordsReady) return;
  let index = 0;
  for (const field of notes.querySelectorAll('p,h4,li,dt,dd,small')) {
   const fragment = document.createDocumentFragment();
   for (const token of field.textContent.match(/\s+|\S+/g) || []) {
    if (!token.trim()) {
     fragment.append(token);
     continue;
    }
    const word = document.createElement('span');
    word.textContent = token;
    word.className = 'project-word';
    word.style.setProperty('--word-delay', (140 + index++ * 24) + 'ms');
    fragment.append(word);
   }
   field.replaceChildren(fragment);
   if (field.matches('li')) {
    field.style.setProperty('--bullet-delay', field.firstElementChild.style.getPropertyValue('--word-delay'));
   }
  }
  wordsReady = true;
 }
 function revealNotes() {
  clearTimeout(revealTimer);
  if (!panel.hidden) notes.dataset.reveal = 'playing';
 }
 function scan() {
  if (panel.hidden || !image.naturalWidth) return;
  if (document.documentElement.dataset.motion === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
   preview.classList.add('scanning');
  }
  revealNotes();
 }
 image.addEventListener('load',scan);
 image.addEventListener('error',()=>{preview.hidden=true;revealNotes();syncPageHeight()});
 for (const button of buttons) {
  button.addEventListener('click',()=>{
   const open=panel.hidden;
   panel.hidden=!open;
   for (const control of buttons) {
    control.setAttribute('aria-expanded',String(open));
    if (control.classList.contains('text-link')) control.textContent=open?'Hide notes −':'Build notes +';
   }
   preview.classList.remove('scanning');
   clearTimeout(revealTimer);
   delete notes.dataset.reveal;
   if(open){
    if (document.documentElement.dataset.motion === 'on') {
     prepareWords();
     notes.dataset.reveal = 'waiting';
     revealTimer = setTimeout(revealNotes, 900);
    }
    if(!image.hasAttribute('src')) image.src=image.dataset.src;
    else if(image.complete) scan();
   }
   syncPageHeight();
  });
 }
}
