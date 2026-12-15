package kr.co.kalpa.pcms.domain.todo;
import kr.co.kalpa.pcms.domain.todo.service.TodoService;
import kr.co.kalpa.pcms.domain.todo.dto.TodoDto;
import kr.co.kalpa.pcms.domain.todo.dto.TodoCreateDto;
import kr.co.kalpa.pcms.domain.todo.dto.TodoUpdateDto;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/todo")
@RequiredArgsConstructor
public class TodoController {

    private final TodoService todoService;

    @PostMapping
    public ResponseEntity<List<TodoDto>> create(@Valid @RequestBody TodoCreateDto createDto) {
        List<TodoDto> result = todoService.register(createDto.getContents());
        return ResponseEntity.ok(result);
    }

    @GetMapping
    public ResponseEntity<List<TodoDto>> list() {
        return ResponseEntity.ok(todoService.getList());
    }

    @PutMapping("/{id}")
    public ResponseEntity<TodoDto> update(@PathVariable Long id, @Valid @RequestBody TodoUpdateDto updateDto) {
        return ResponseEntity.ok(todoService.modify(id, updateDto.getContent()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        todoService.remove(id);
        return ResponseEntity.ok(Map.of("result", "success"));
    }
}
