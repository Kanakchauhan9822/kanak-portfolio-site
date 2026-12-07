function syncPageHeight() {
 if (window.ScrollTrigger) ScrollTrigger.refresh();
}

for (const panel of document.querySelectorAll('.inline-build')) {
 const buttons = Array.from(document.querySelectorAll('[aria-controls="'+panel.id+'"]'));
 const preview = panel.querySelector('.project-preview');
 const image = preview.querySelector('img');
 function scan() {
  if (panel.hidden || !image.naturalWidth) return;
  if (document.documentElement.dataset.motion === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
   preview.classList.add('scanning');
  }
 }
 image.addEventListener('load',scan);
 image.addEventListener('error',()=>{preview.hidden=true;syncPageHeight()});
 for (const button of buttons) {
  button.addEventListener('click',()=>{
   const open=panel.hidden;
   panel.hidden=!open;
   for (const control of buttons) {
    control.setAttribute('aria-expanded',String(open));
    if (control.classList.contains('text-link')) control.textContent=open?'Hide notes −':'Build notes +';
   }
   preview.classList.remove('scanning');
   if(open){
    if(!image.hasAttribute('src')) image.src=image.dataset.src;
    else if(image.complete) scan();
   }
   syncPageHeight();
  });
 }
}
