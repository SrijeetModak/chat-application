package com.chat.app.services;

import com.chat.app.entities.Message;
import com.chat.app.entities.Room;
import com.chat.app.repositories.RoomRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RoomService {

    private final RoomRepository roomRepository;

    public RoomService(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    // create room
    public Room createRoom(String roomId) {
        if (roomRepository.findByRoomId(roomId) != null) {
            return null; // room already exists
        }

        Room room = new Room();
        room.setRoomId(roomId);
        return roomRepository.save(room);
    }

    // join room
    public Room getRoomByRoomId(String roomId) {
        return roomRepository.findByRoomId(roomId);
    }

    // get paginated messages
    public List<Message> getMessages(
            String roomId,
            int page,
            int size
    ) {
        Room room = roomRepository.findByRoomId(roomId);
        if (room == null) {
            return null;
        }

        List<Message> messages = room.getMessages();

        int start = Math.max(0, messages.size() - (page + 1) * size);
        int end = Math.min(messages.size(), start + size);

        return messages.subList(start, end);
    }
}

