(() => {
    'use strict';
    const icon = (path) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        for (const [key, value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'icon'})) svg.setAttribute(key,value);
        const shape=document.createElementNS(svg.namespaceURI,'path'); shape.setAttribute('d',path); svg.append(shape); return svg;
    };
    const live=document.createElement('div'); live.className='sr-only'; live.setAttribute('role','status'); document.body.append(live);
    const announce=(text)=>{live.textContent=text;};
    const button=(text,classes='')=>{const el=document.createElement('button');el.type='button';el.className=classes;el.textContent=text;return el;};
    function shell(title) {
        const dialog=document.createElement('dialog'); dialog.className='entry-dialog';
        const heading=document.createElement('h2'); heading.id='dialog-heading-'+(++shell.count); heading.textContent=title;
        dialog.setAttribute('aria-labelledby',heading.id);
        const header=document.createElement('header'); header.className='dialog-header';
        const close=button('','dialog-close');close.append(icon('m6 6 12 12M6 18 18 6'));close.setAttribute('aria-label','Close dialog');close.title='Close (Esc)';close.onclick=()=>dialog.close();
        header.append(heading,close);dialog.append(header);document.body.append(dialog);
        dialog.addEventListener('close',()=>document.body.classList.toggle('dialog-open',!!document.querySelector('dialog[open]')));
        return dialog;
    }
    shell.count=0;
    const open=(dialog)=>{dialog.showModal();document.body.classList.add('dialog-open');};
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; }
        catch {
            const area=document.createElement('textarea');area.value=text;area.className='clipboard-fallback';
            (document.querySelector('dialog[open]')||document.body).append(area);area.select();
            const copied=document.execCommand('copy');area.remove();return copied;
        }
    }
    function shareFallback(title,text,url) {
        const dialog=shell(title),body=document.createElement('div');body.className='dialog-body';
        const label=document.createElement('label');label.textContent='Share message';
        const message=document.createElement('textarea'); message.readOnly=true;message.rows=5;message.value=text+'\n'+url;message.setAttribute('aria-label','Share message');
        const actions=document.createElement('div');actions.className='share-options';
        const whatsapp=document.createElement('a');whatsapp.className='button primary';whatsapp.textContent='WhatsApp';whatsapp.href='https://wa.me/?text='+encodeURIComponent(message.value);whatsapp.target='_blank';whatsapp.rel='noopener';
        const brand=document.createElement('img');brand.src='/images/whatsapp.svg';brand.alt='';brand.className='icon brand-whatsapp';brand.width=24;brand.height=24;whatsapp.prepend(brand);
        const email=document.createElement('a');email.className='button blue';email.textContent='Email';email.href='mailto:?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(message.value);
        const copy=button('Copy message');copy.onclick=async()=>{if(await copyText(message.value)){copy.textContent='Copied';announce('Share message copied');}else{message.focus();message.select();announce('Select and copy the share message');}};
        actions.append(whatsapp,email,copy);body.append(label,message,actions);dialog.append(body);dialog.addEventListener('close',()=>dialog.remove(),{once:true});open(dialog);
    }
    document.addEventListener('click',async(event)=>{
        const eye=event.target.closest('[data-password-toggle]');
        if(eye){const input=document.getElementById(eye.dataset.passwordToggle);const visible=input.type==='password';input.type=visible?'text':'password';eye.setAttribute('aria-pressed',String(visible));eye.setAttribute('aria-label',(visible?'Hide ':'Show ')+(document.querySelector('label[for="'+CSS.escape(input.id)+'"]')?.textContent||'password'));eye.title=visible?'Hide password':'Show password';eye.replaceChildren(icon('M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z'+(visible?'M3 3l18 18':'')));return;}
        const copy=event.target.closest('[data-copy]');
        if(copy){const input=document.querySelector(copy.dataset.copy);if(await copyText(input.value)){announce('Copied to clipboard');copy.replaceChildren(icon('m5 12 4 4L19 6'),document.createTextNode('Copied'));}else{input.focus();input.select();}return;}
        const share=event.target.closest('[data-share-url]');
        if(share){const {shareTitle:title,shareText:text,shareUrl:url}=share.dataset;
            if(navigator.share){try{await navigator.share({title,text,url});return;}catch(error){if(error.name==='AbortError')return;}}
            shareFallback(title,text,url);
        }
    });

    // Enhance the existing server forms without changing routes, CSRF or native validation.
    const forms=[...document.querySelectorAll('.portal-content form[method="post"]')].filter(form=>form.querySelector('input:not([type="hidden"]),select,textarea'));
    let pending=null;try{pending=JSON.parse(sessionStorage.getItem('pharma-entry-form'));sessionStorage.removeItem('pharma-entry-form');}catch{}
    const errors=document.querySelector('.portal-content > .feedback.error');
    const targets=new Map();
    forms.forEach((form,index)=>{
        const details=form.closest('details'),section=form.closest('section.panel');
        const summary=details?.querySelector(':scope > summary');
        const title=(summary?.textContent||section?.querySelector('h2')?.textContent||'Enter details').trim();
        const dialog=shell(title);dialog.id='entry-dialog-'+index;
        const launcher=button(title,'entry-launcher');launcher.append(icon('M12 5v14M5 12h14'));launcher.setAttribute('aria-haspopup','dialog');launcher.setAttribute('aria-controls',dialog.id);launcher.onclick=()=>open(dialog);
        const formKey=location.pathname+'|'+new URL(form.action).pathname+'|'+index;
        const originalParent=form.parentElement;
        if(details&&summary){
            const card=document.createElement('div');card.className='details-card dialog-launch-card';card.append(launcher);details.replaceWith(card);
        }else{originalParent.insertBefore(launcher,form);}
        if(section?.id)targets.set(section.id,dialog);
        const body=document.createElement('div');body.className='dialog-body';
        if(details){const context=details.querySelector('.details-body');if(context)for(const child of [...context.children])if(child!==form)body.append(child);}
        const footer=document.createElement('footer');footer.className='dialog-footer';
        const cancel=button('Cancel');cancel.onclick=()=>dialog.close();footer.append(cancel);
        for(const node of [...form.childNodes]){
            if(node.nodeType===1 && node.matches('button:not([type="button"]),input[type="submit"]'))footer.append(node);
            else body.append(node);
        }
        form.classList.add('dialog-form');form.append(body,footer);dialog.append(form);
        form.addEventListener('submit',()=>{try{sessionStorage.setItem('pharma-entry-form',JSON.stringify({key:formKey}));}catch{}});
        if(errors&&pending?.key===formKey){body.prepend(errors.cloneNode(true));open(dialog);}
    });
    document.addEventListener('click',(event)=>{
        const link=event.target.closest('a[href^="#"]');if(!link)return;
        const dialog=targets.get(link.getAttribute('href').slice(1));if(dialog){event.preventDefault();open(dialog);}
    });
    const initial=targets.get(location.hash.slice(1));if(initial&&!document.querySelector('dialog[open]'))open(initial);
})();
