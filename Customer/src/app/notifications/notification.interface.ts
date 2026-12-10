export interface Notification {
    id: string;
    title: string;
    message: string;
    type: 'reservation' | 'system';
    createdAt: string;
    read: boolean;
    userId?: string;
    reservation?: {
        id: string;
        name: string;
        status: string;
    };
}