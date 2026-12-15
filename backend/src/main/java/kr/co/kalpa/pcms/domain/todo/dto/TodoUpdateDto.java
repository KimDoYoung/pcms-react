package kr.co.kalpa.pcms.domain.todo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TodoUpdateDto {

    @NotBlank(message = "내용을 입력해 주세요.")
    @Size(max = 300, message = "할 일은 300자 이내로 입력해 주세요.")
    private String content;
}
