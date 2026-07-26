const socket = io();

// DOM Elementleri
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const errorMsg = document.getElementById('error-msg');
const chatBox = document.getElementById('chat-box');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const attachBtn = document.getElementById('attach-btn');
const fileInput = document.getElementById('file-input');
const contextMenu = document.getElementById('context-menu');

// Durum Değişkenleri
let myUsername = '';
let myId = '';
let replyingTo = null;
let selectedMessage = null; 

// Regex: Sadece büyük/küçük İngilizce ve Türkçe karakterler, 3-16 uzunluk.
const nameRegex = /^[a-zA-ZçÇğĞıİöÖşŞüÜ]{3,16}$/;

// --- GİRİŞ İŞLEMLERİ ---
usernameInput.addEventListener('input', () => {
    if(nameRegex.test(usernameInput.value)) {
        errorMsg.style.opacity = '0';
        usernameInput.style.borderColor = '#3b82f6';
    } else {
        errorMsg.style.opacity = '1';
        usernameInput.style.borderColor = '#ef4444';
    }
});

joinBtn.addEventListener('click', () => {
    const username = usernameInput.value;
    if(nameRegex.test(username)) {
        myUsername = username;
        socket.emit('join', myUsername);
        
        loginScreen.style.opacity = '0';
        setTimeout(() => {
            loginScreen.classList.remove('active');
            chatScreen.classList.add('active');
            myId = socket.id;
        }, 400);
    }
});

// --- MESAJ GÖNDERME ---
function sendMessage(type = 'text', content, fileName = null) {
    if (!content) return;
    
    socket.emit('chat_message', {
        type: type,
        content: content,
        fileName: fileName,
        replyTo: replyingTo
    });
    
    messageInput.value = '';
    cancelReply();
}

sendBtn.addEventListener('click', () => {
    if(messageInput.value.trim() !== '') {
        sendMessage('text', messageInput.value.trim());
    }
});

// --- DOSYA GÖNDERME ---
attachBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if(!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        const base64Data = event.target.result;
        let type = 'file';
        if(file.type.startsWith('image/')) type = 'image';
        if(file.type.startsWith('video/')) type = 'video';
        
        sendMessage(type, base64Data, file.name);
    };
    reader.readAsDataURL(file);
    fileInput.value = ''; 
});

// --- SOKET DİNLEYİCİLERİ ---
socket.on('chat_message', (data) => {
    renderMessage(data);
    chatBox.scrollTop = chatBox.scrollHeight;
});

socket.on('delete_message', (id) => {
    const msgElement = document.getElementById(`msg-${id}`);
    if(msgElement) msgElement.remove();
});

socket.on('edit_message', (data) => {
    const textElement = document.getElementById(`text-${data.id}`);
    if(textElement) {
        textElement.innerText = data.newContent + ' (Düzenlendi)';
    }
});

// --- ARAYÜZ OLUŞTURMA & UZUN BASMA ---
function renderMessage(data) {
    const isOwn = data.sender === myUsername;
    
    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${isOwn ? 'own' : 'other'}`;
    wrapper.id = `msg-${data.id}`;
    
    wrapper.dataset.id = data.id;
    wrapper.dataset.sender = data.sender;
    wrapper.dataset.type = data.type;
    wrapper.dataset.isOwn = isOwn;

    let htmlContent = '';
    
    if(!isOwn) htmlContent += `<div class="sender-name">${data.sender}</div>`;
    
    htmlContent += `<div class="message-bubble" id="bubble-${data.id}">`;
    
    if(data.replyTo) {
        htmlContent += `<div class="replied-to">
            <strong>${data.replyTo.sender}</strong><br>
            <span>${data.replyTo.content.substring(0, 40)}${data.replyTo.content.length > 40 ? '...' : ''}</span>
        </div>`;
    }

    if(data.type === 'text') {
        htmlContent += `<span id="text-${data.id}">${data.content}</span>`;
        wrapper.dataset.textContent = data.content;
    } else if (data.type === 'image') {
        htmlContent += `<img src="${data.content}" class="message-image">`;
    } else if (data.type === 'video') {
        htmlContent += `<video src="${data.content}" controls class="message-video"></video>`;
    } else {
        htmlContent += `<a href="${data.content}" download="${data.fileName}" style="color: white; text-decoration: underline;"><i class="fas fa-file"></i> ${data.fileName}</a>`;
    }

    htmlContent += `<div class="timestamp">${data.timestamp}</div></div>`;
    wrapper.innerHTML = htmlContent;
    chatBox.appendChild(wrapper);

    const bubble = wrapper.querySelector('.message-bubble');
    let pressTimer;

    bubble.addEventListener('touchstart', (e) => {
        pressTimer = window.setTimeout(() => {
            showContextMenu(e, wrapper.dataset);
        }, 500); 
    });

    bubble.addEventListener('touchend', () => clearTimeout(pressTimer));
    bubble.addEventListener('touchmove', () => clearTimeout(pressTimer));
}

// --- CONTEXT MENU İŞLEMLERİ (TAŞMA KONTROLLÜ) ---
function showContextMenu(event, msgData) {
    if(navigator.vibrate) navigator.vibrate(50);
    
    selectedMessage = msgData;
    const touch = event.touches[0];
    
    const isOwn = msgData.isOwn === 'true';
    const isText = msgData.type === 'text';

    document.getElementById('menu-delete').style.display = isOwn ? 'flex' : 'none';
    document.getElementById('menu-edit').style.display = (isOwn && isText) ? 'flex' : 'none';
    document.getElementById('menu-copy').style.display = isText ? 'flex' : 'none';

    // Menüyü görünür yapıp ölçülerini alıyoruz
    contextMenu.classList.remove('hidden');
    
    const menuWidth = contextMenu.offsetWidth || 160;
    const menuHeight = contextMenu.offsetHeight || 200;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    
    let posX = touch.clientX;
    let posY = touch.clientY;
    
    // Sağdan taşıyorsa sola kaydır
    if (posX + menuWidth > windowWidth - 10) {
        posX = windowWidth - menuWidth - 10;
    }
    
    // Alttan taşıyorsa yukarı kaydır
    if (posY + menuHeight > windowHeight - 10) {
        posY = posY - menuHeight - 10;
    }
    
    if (posX < 10) posX = 10;
    if (posY < 10) posY = 10;

    contextMenu.style.left = `${posX}px`;
    contextMenu.style.top = `${posY}px`;
    
    setTimeout(() => contextMenu.classList.add('show'), 10);
}

document.addEventListener('touchstart', (e) => {
    if(!contextMenu.contains(e.target) && !e.target.closest('.message-bubble')) {
        contextMenu.classList.remove('show');
        setTimeout(() => contextMenu.classList.add('hidden'), 200);
    }
});

document.getElementById('menu-copy').addEventListener('click', () => {
    if(selectedMessage && selectedMessage.textContent) {
        navigator.clipboard.writeText(selectedMessage.textContent);
    }
    contextMenu.classList.remove('show');
});

document.getElementById('menu-delete').addEventListener('click', () => {
    if(selectedMessage) socket.emit('delete_message', selectedMessage.id);
    contextMenu.classList.remove('show');
});

document.getElementById('menu-reply').addEventListener('click', () => {
    replyingTo = {
        sender: selectedMessage.sender,
        content: selectedMessage.type === 'text' ? selectedMessage.textContent : `[${selectedMessage.type.toUpperCase()}]`
    };
    messageInput.placeholder = `${selectedMessage.sender} kullanıcısına yanıt veriliyor...`;
    contextMenu.classList.remove('show');
    messageInput.focus();
});

document.getElementById('menu-edit').addEventListener('click', () => {
    const newText = prompt('Mesajı düzenle:', selectedMessage.textContent);
    if(newText && newText !== selectedMessage.textContent) {
        socket.emit('edit_message', { id: selectedMessage.id, newContent: newText });
    }
    contextMenu.classList.remove('show');
});

function cancelReply() {
    replyingTo = null;
    messageInput.placeholder = "Mesaj yaz...";
}
