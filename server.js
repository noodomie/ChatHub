const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// Dosya gönderimi için maksimum boyutu 50MB yapıyoruz
const io = new Server(server, {
    maxHttpBufferSize: 5e7 
});

app.use(express.static('public'));

io.on('connection', (socket) => {
    console.log('Bir kullanıcı bağlandı:', socket.id);

    // Kullanıcı giriş yaptığında
    socket.on('join', (username) => {
        socket.username = username;
        // Geçmiş mesajları tutmak istersen buraya eklenebilir, şimdilik anlık yayın yapıyoruz
        socket.broadcast.emit('system_message', `${username} sohbete katıldı.`);
    });

    // Yeni mesaj veya medya geldiğinde
    socket.on('chat_message', (data) => {
        // Mesaja benzersiz bir ID ve gönderen bilgisini ekliyoruz
        const messageData = {
            id: Date.now().toString() + Math.random().toString(36).substring(2, 7),
            sender: socket.username,
            senderId: socket.id,
            type: data.type, // 'text', 'image', 'video', 'file'
            content: data.content,
            replyTo: data.replyTo || null,
            fileName: data.fileName || null,
            timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        };
        io.emit('chat_message', messageData);
    });

    // Mesaj silme olayı
    socket.on('delete_message', (messageId) => {
        io.emit('delete_message', messageId);
    });

    // Mesaj düzenleme olayı
    socket.on('edit_message', (data) => {
        io.emit('edit_message', { id: data.id, newContent: data.newContent });
    });

    socket.on('disconnect', () => {
        if (socket.username) {
            io.emit('system_message', `${socket.username} sohbetten ayrıldı.`);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Sunucu ${PORT} portunda çalışıyor.`);
});
