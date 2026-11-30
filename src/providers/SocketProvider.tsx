import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAtomValue } from "jotai";
import { userAtom } from "../store/user-store";
import { useQueryClient } from "@tanstack/react-query";
import { SocketCommand } from "../types/socket.types";
import { getSocketUrl } from "../config/env";
import { getData } from "../services/api-service";

// The admin session cookie lives on the panel's origin and may not reach the socket host, so the
// cookie-authenticated API issues a short-lived socket-only token for each (re)connection.
const fetchSocketToken = async (): Promise<string | undefined> => {
    try {
        const res = await getData<{ data?: { token?: string } }>({ url: "auth/socket-token" });
        return res?.data?.token || undefined;
    } catch {
        return undefined;
    }
};

let warnedNoSocketHost = false;

interface SocketContextType {
    socket: Socket | null;
    isConnected: boolean;
    activeConversationId: string | null;
    setActiveConversationId: (id: string | null) => void;
    joinConversation: (conversationId: string) => void;
    leaveConversation: (conversationId: string) => void;
    sendTypingStart: (conversationId: string) => void;
    sendTypingStop: (conversationId: string) => void;
}

const SocketContext = createContext<SocketContextType>({
    socket: null,
    isConnected: false,
    activeConversationId: null,
    setActiveConversationId: () => {},
    joinConversation: () => {},
    leaveConversation: () => {},
    sendTypingStart: () => {},
    sendTypingStop: () => {},
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const user = useAtomValue(userAtom);
    const queryClient = useQueryClient();
    const [isConnected, setIsConnected] = useState(false);
    const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
    const socketRef = useRef<Socket | null>(null);
    const activeConvoRef = useRef<string | null>(null);
    activeConvoRef.current = activeConversationId;

    useEffect(() => {
        if (!user || !user.id) {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
                setIsConnected(false);
            }
            return;
        }

        const socketUrl = getSocketUrl();
        if (!socketUrl) {
            if (!warnedNoSocketHost) {
                warnedNoSocketHost = true;
                console.warn("[Socket] VITE_SOCKET_URL is not set; real-time updates are off.");
            }
            return;
        }
        const socket = io(socketUrl, {
            withCredentials: true,
            transports: ["websocket", "polling"],
            autoConnect: true,
            reconnection: true,
            // Exponential backoff with jitter, capped at 30s, so an outage is not hammered
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 30_000,
            randomizationFactor: 0.5,
            // Called on every (re)connect: a fresh socket token, plus the admin scope for the
            // same-origin cookie fallback when the token request fails
            auth: (cb) => {
                void fetchSocketToken().then((token) => cb(token ? { token, scope: "admin" } : { scope: "admin" }));
            }
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            setIsConnected(true);
            if (activeConvoRef.current) {
                socket.emit(SocketCommand.JOIN_CONVERSATION, { conversationId: activeConvoRef.current });
            }
        });

        socket.on("disconnect", () => {
            setIsConnected(false);
        });

        socket.on("reconnect", () => {
            setIsConnected(true);
            if (activeConvoRef.current) {
                socket.emit(SocketCommand.JOIN_CONVERSATION, { conversationId: activeConvoRef.current });
            }
            queryClient.invalidateQueries({ queryKey: ["admin-conversations"] });
            queryClient.invalidateQueries({ queryKey: ["admin-orders", 1] });
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
            setIsConnected(false);
        };
    }, [user?.id, queryClient]);

    const joinConversation = (conversationId: string) => {
        if (!conversationId) return;
        setActiveConversationId(conversationId);
        if (socketRef.current && socketRef.current.connected) {
            socketRef.current.emit(SocketCommand.JOIN_CONVERSATION, { conversationId });
        }
    };

    const leaveConversation = (conversationId: string) => {
        if (!conversationId) return;
        if (activeConversationId === conversationId) {
            setActiveConversationId(null);
        }
        if (socketRef.current && socketRef.current.connected) {
            socketRef.current.emit(SocketCommand.LEAVE_CONVERSATION, { conversationId });
        }
    };

    const sendTypingStart = (conversationId: string) => {
        if (!conversationId || !socketRef.current || !socketRef.current.connected) return;
        socketRef.current.emit(SocketCommand.TYPING_START, { conversationId });
    };

    const sendTypingStop = (conversationId: string) => {
        if (!conversationId || !socketRef.current || !socketRef.current.connected) return;
        socketRef.current.emit(SocketCommand.TYPING_STOP, { conversationId });
    };

    return (
        <SocketContext.Provider
            value={{
                socket: socketRef.current,
                isConnected,
                activeConversationId,
                setActiveConversationId,
                joinConversation,
                leaveConversation,
                sendTypingStart,
                sendTypingStop
            }}
        >
            {children}
        </SocketContext.Provider>
    );
};
