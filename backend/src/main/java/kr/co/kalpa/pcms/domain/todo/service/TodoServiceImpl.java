package kr.co.kalpa.pcms.domain.todo.service;
import kr.co.kalpa.pcms.domain.todo.entity.Todo;
import kr.co.kalpa.pcms.domain.todo.dto.TodoDto;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class TodoServiceImpl implements TodoService {

    private final TodoMapper todoMapper;

    @Override
    public List<TodoDto> register(List<String> contents) {
        List<Todo> todoList = contents.stream()
                .map(content -> Todo.builder().content(content).build())
                .collect(Collectors.toList());

        todoMapper.insertTodoList(todoList);

        return todoList.stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TodoDto> getList() {
        return todoMapper.selectTodoList().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Override
    public TodoDto modify(Long id, String content) {
        if (todoMapper.updateTodo(id, content) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "할 일을 찾을 수 없습니다.");
        }
        return toDto(todoMapper.selectTodo(id));
    }

    @Override
    public void remove(Long id) {
        todoMapper.deleteTodo(id);
    }

    private TodoDto toDto(Todo todo) {
        return TodoDto.builder()
                .id(todo.getId())
                .content(todo.getContent())
                .createdAt(todo.getCreatedAt())
                .build();
    }
}
