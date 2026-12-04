import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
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
    // Kept in state (not only a ref) so consumers re-render and re-subscribe when the socket is created or replaced.
    const [socket, setSocket] = useState<Socket | null>(null);
    const activeConvoRef = useRef<string | null>(null);
    activeConvoRef.current = activeConversationId;

    useEffect(() => {
        if (!user || !user.id) return;

        const socketUrl = getSocketUrl();
        if (!socketUrl) {
            if (!warnedNoSocketHost) {
                warnedNoSocketHost = true;
                console.warn("[Socket] VITE_SOCKET_URL is not set; real-time updates are off.");
            }
            return;
        }
        const instance = io(socketUrl, {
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

        // "connect" fires on the first connection and on every reconnection, so the room is re-joined here.
        instance.on("connect", () => {
            setIsConnected(true);
            if (activeConvoRef.current) {
                instance.emit(SocketCommand.JOIN_CONVERSATION, { conversationId: activeConvoRef.current });
            }
        });

        instance.on("disconnect", () => {
            setIsConnected(false);
        });

        // In Socket.IO v4 "reconnect" is emitted by the Manager (socket.io), not by the socket itself.
        // Events may have been missed while offline, so refresh the data that real-time updates keep current.
        const handleReconnect = () => {
            queryClient.invalidateQueries({ queryKey: ["admin-conversations"] });
            queryClient.invalidateQueries({ queryKey: ["admin-orders", 1] });
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
        };
        instance.io.on("reconnect", handleReconnect);

        setSocket(instance);

        return () => {
            instance.io.off("reconnect", handleReconnect);
            instance.disconnect();
            setSocket(null);
            setIsConnected(false);
        };
    }, [user?.id, queryClient]);

    const joinConversation = useCallback((conversationId: string) => {
        if (!conversationId) return;
        setActiveConversationId(conversationId);
        if (socket?.connected) {
            socket.emit(SocketCommand.JOIN_CONVERSATION, { conversationId });
        }
    }, [socket]);

    const leaveConversation = useCallback((conversationId: string) => {
        if (!conversationId) return;
        setActiveConversationId((current) => (current === conversationId ? null : current));
        if (socket?.connected) {
            socket.emit(SocketCommand.LEAVE_CONVERSATION, { conversationId });
        }
    }, [socket]);

    const sendTypingStart = useCallback((conversationId: string) => {
        if (!conversationId || !socket?.connected) return;
        socket.emit(SocketCommand.TYPING_START, { conversationId });
    }, [socket]);

    const sendTypingStop = useCallback((conversationId: string) => {
        if (!conversationId || !socket?.connected) return;
        socket.emit(SocketCommand.TYPING_STOP, { conversationId });
    }, [socket]);

    const value = useMemo<SocketContextType>(() => ({
        socket,
        isConnected,
        activeConversationId,
        setActiveConversationId,
        joinConversation,
        leaveConversation,
        sendTypingStart,
        sendTypingStop
    }), [socket, isConnected, activeConversationId, joinConversation, leaveConversation, sendTypingStart, sendTypingStop]);

    return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};
