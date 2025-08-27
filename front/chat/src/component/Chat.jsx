import { useState, useRef, useEffect } from 'react';
import {
    Box,
    Paper,
    Stack,
    TextField,
    Button,
    Typography,
    Divider,
    Avatar,
} from '@mui/material';
import Badge from '@mui/material/Badge';
import { styled } from '@mui/material/styles';

// StyledBadge для онлайн-индикатора
const StyledBadge = styled(Badge)(({ theme }) => ({
    '& .MuiBadge-badge': {
        backgroundColor: '#44b700',
        color: '#44b700',
        boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
        '&::after': {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            animation: 'ripple 1.2s infinite ease-in-out',
            border: '1px solid currentColor',
            content: '""',
        },
    },
    '@keyframes ripple': {
        '0%': {
            transform: 'scale(.8)',
            opacity: 1,
        },
        '100%': {
            transform: 'scale(2.4)',
            opacity: 0,
        },
    },
}));

import { io } from "socket.io-client";
// socket теперь создаётся динамически, чтобы передавать имя




// Message bubble
const Bubble = styled(Paper, { shouldForwardProp: (p) => p !== 'owner' })(({ theme, owner }) => ({
    padding: theme.spacing(1.5, 2),
    maxWidth: 320,
    background: owner
        ? theme.palette.success.light
        : theme.palette.primary.light,
    color: owner ? theme.palette.text.primary : theme.palette.primary.contrastText,
    alignSelf: owner ? 'flex-start' : 'flex-end',
    borderRadius: 12,
    borderTopLeftRadius: owner ? 4 : 12,
    borderTopRightRadius: owner ? 12 : 4,
    position: 'relative',
    boxShadow: '0 2px 6px -2px rgba(0,0,0,0.15)'
}));

const Timestamp = styled(Typography)(({ theme }) => ({
    fontSize: 11,
    opacity: 0.6,
    marginTop: 4,
    display: 'block',
    textAlign: 'right'
}));

// Helpers for avatar colors & initials
function stringToColor(str = '') {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    return `hsl(${h},70%,55%)`;
}

function getInitials(name = '') {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(p => p[0].toUpperCase())
        .join('') || 'U';
}

export default function Chat() {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [name, setName] = useState('');
    const [fetchResult, setFetchResult] = useState(null); // удалить после отладки
    const [fetchError, setFetchError] = useState(null);   // удалить после отладки
    const [users, setUsers] = useState([]); // список подключённых пользователей
    const scrollRef = useRef(null);
    const socketRef = useRef();
    // (Обработка users теперь только через socketRef.current в основном useEffect)

    // Загрузка всех сообщений из MongoDB при монтировании
    useEffect(() => {
        fetch('http://localhost:8181/api/messages')
            .then(async res => {
                const text = await res.text();
                let data;
                try {
                    data = JSON.parse(text);
                } catch (e) {
                    setFetchError('Ошибка парсинга JSON: ' + e.message + '\nОтвет: ' + text);
                    setFetchResult(text);
                    return;
                }
                setFetchResult(data);
                setMessages(Array.isArray(data) ? data.map(m => ({
                    ...m,
                    ts: m.createdAt ? new Date(m.createdAt) : new Date()
                })) : []);
            })
            .catch(err => {
                setFetchError('Ошибка загрузки сообщений: ' + err.message);
            });
    }, []);

    // Подключение socket.io с передачей имени
    useEffect(() => {
        if (socketRef.current) {
            socketRef.current.disconnect();
        }
        socketRef.current = io("http://localhost:8181", { auth: { name: name.trim() || 'Me' } });

        // При получении сообщения с сервера добавляем его в список
        const socket = socketRef.current;
        const messageHandler = (msg) => {
            setMessages((prev) => [
                ...prev,
                { ...msg, ts: msg.createdAt ? new Date(msg.createdAt) : new Date() }
            ]);
        };
        socket.on('message', messageHandler);

        // Получение списка пользователей
        const usersHandler = (userList) => {
            setUsers(Array.isArray(userList) ? userList : []);
        };
        socket.on('users', usersHandler);

        return () => {
            socket.off('message', messageHandler);
            socket.off('users', usersHandler);
            socket.disconnect();
        };
    }, [name]);
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const send = () => {
        if (!input.trim()) return;
        const user = name.trim() || 'Me';
        const msg = {
            id: Date.now(),
            user,
            text: input.trim(),
            ts: new Date().toISOString(),
        };
        if (socketRef.current) {
            socketRef.current.emit('message send', msg);
        }
        setInput('');
    };

    const handleKey = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
        }
    };
    // console.log('messages:', messages);
    // console.log('fetchResult:', fetchResult);
    // console.log('fetchError:', fetchError);

    return (
        <Box sx={{
            minHeight: '100dvh',
            bgcolor: 'background.default',
            display: 'flex',
            alignItems: { xs: 'stretch', sm: 'center' },
            justifyContent: { xs: 'stretch', sm: 'center' },
            p: { xs: 0, sm: 4 },
            fontFamily: 'sans-serif'
        }}>
            <Paper
                elevation={3}
                sx={{
                    width: { xs: '100%', sm: 720 },
                    height: { xs: '100dvh', sm: 'auto' },
                    minHeight: { sm: 480 },
                    borderRadius: { xs: 0, sm: 2 },
                    boxShadow: { xs: 'none', sm: 3 },
                    p: 2,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1
                }}
            >
                {/* Список пользователей онлайн */}
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 600,
                        px: 1,
                        position: 'sticky',
                        top: 0,
                        zIndex: 2,
                        bgcolor: 'background.paper',
                        pb: 1
                    }}
                >
                    BorisApp
                </Typography>
                <Divider />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, pt: 0.5, pb: 0.5 }}>
                    {users.map((u, idx) => (
                        <StyledBadge
                            key={u.id || u._id || u.name || idx}
                            overlap="circular"
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                            variant="dot"
                        >
                            <Avatar sx={{ bgcolor: stringToColor(u.name), width: 32, height: 32, fontSize: 13 }}>
                                {getInitials(u.name)}
                            </Avatar>
                        </StyledBadge>
                    ))}
                </Box>
              
                {/* fetchError и fetchResult убраны из интерфейса */}
                <Divider />
                <Box ref={scrollRef} sx={{ flex: 1, overflowY: 'auto', px: 1, py: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {messages.map(m => {
                        const owner = m.user === (name.trim() || 'Me');
                        return (
                            <Stack
                                key={m._id || m.id}
                                direction="row"
                                spacing={1}
                                alignItems="flex-start" /* avatar at top */
                                justifyContent={owner ? 'flex-start' : 'flex-end'}
                                sx={{ alignSelf: owner ? 'flex-start' : 'flex-end', maxWidth: '100%' }}
                            >
                                {owner && (
                                    <Avatar sx={{ bgcolor: stringToColor(m.user), width: 36, height: 36, fontSize: 14 }}>
                                        {getInitials(m.user)}
                                    </Avatar>
                                )}
                                <Box maxWidth={340} sx={{ display: 'flex', flexDirection: 'column' }}>
                                    {!owner && (
                                        <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block', textAlign: 'right' }}>
                                            {m.user}
                                        </Typography>
                                    )}
                                    <Bubble owner={owner}>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word',
                                                overflowWrap: 'anywhere'
                                            }}
                                        >
                                            {m.text}
                                        </Typography>
                                        <Timestamp variant="caption">
                                            {m.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </Timestamp>
                                    </Bubble>
                                </Box>
                                {!owner && (
                                    <Avatar sx={{ bgcolor: stringToColor(m.user), width: 36, height: 36, fontSize: 14 }}>
                                        {getInitials(m.user)}
                                    </Avatar>
                                )}
                            </Stack>
                        );
                    })}
                </Box>
                <Box sx={{
                    position: 'sticky',
                    bottom: 0,
                    zIndex: 2,
                    bgcolor: 'background.paper',
                    pt: 1
                }}>
                    <Stack direction="row" spacing={1}>
                        <TextField
                            fullWidth
                            multiline
                            maxRows={4}
                            size="small"
                            placeholder="Enter your message"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKey}
                        />
                        <Button variant="contained" onClick={send} sx={{ minWidth: 96 }}>Send</Button>
                    </Stack>
                    <TextField
                        size="small"
                        sx={{ mt: 1, width: 220 }}
                        label="Your name"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </Box>
            </Paper>
        </Box>
    );
}
