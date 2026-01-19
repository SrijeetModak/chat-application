package com.chat.app.controllers;

import com.chat.app.entities.Message;
import com.chat.app.entities.Room;
import com.chat.app.services.RoomService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/rooms")
@CrossOrigin("http://localhost:5173")
public class RoomController {

    private final RoomService roomService;

    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    // create room
    @PostMapping
    public ResponseEntity<?> createRoom(@RequestBody String roomId) {

        Room room = roomService.createRoom(roomId);

        if (room == null) {
            return ResponseEntity.badRequest()
                    .body("Room already exists!");
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(room);
    }

    // join room
    @GetMapping("/{roomId}")
    public ResponseEntity<?> joinRoom(
            @PathVariable String roomId
    ) {
        Room room = roomService.getRoomByRoomId(roomId);

        if (room == null) {
            return ResponseEntity.badRequest()
                    .body("Room not found!!");
        }

        return ResponseEntity.ok(room);
    }

    // get messages of room (pagination)
    @GetMapping("/{roomId}/messages")
    public ResponseEntity<List<Message>> getMessages(
            @PathVariable String roomId,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size
    ) {

        List<Message> messages = roomService.getMessages(roomId, page, size);

        if (messages == null) {
            return ResponseEntity.badRequest().build();
        }

        return ResponseEntity.ok(messages);
    }
}

