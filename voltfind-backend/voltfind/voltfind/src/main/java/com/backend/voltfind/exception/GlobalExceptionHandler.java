package com.backend.voltfind.exception;

import org.springframework.boot.autoconfigure.web.WebProperties;
import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.boot.webflux.autoconfigure.error.AbstractErrorWebExceptionHandler;
import org.springframework.boot.webflux.error.ErrorAttributes;
import org.springframework.context.ApplicationContext;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerCodecConfigurer;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.*;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.util.Map;

@Component
@Order(-2)
public class GlobalExceptionHandler extends AbstractErrorWebExceptionHandler {

    public GlobalExceptionHandler(ErrorAttributes errorAttributes,
                                  ApplicationContext applicationContext,
                                  ServerCodecConfigurer serverCodecConfigurer) {
        super(errorAttributes, applicationContext.getBean(WebProperties.class).getResources(), applicationContext);
        this.setMessageWriters(serverCodecConfigurer.getWriters());
    }

    @Override
    protected RouterFunction<ServerResponse> getRoutingFunction(ErrorAttributes errorAttributes) {
        return RouterFunctions.route(RequestPredicates.all(), this::renderErrorResponse);
    }

    private Mono<ServerResponse> renderErrorResponse(ServerRequest request) {
        Map<String, Object> errorPropertiesMap = getErrorAttributes(request, ErrorAttributeOptions.defaults());

        int status = (int) errorPropertiesMap.getOrDefault("status", 500);
        HttpStatus httpStatus = HttpStatus.resolve(status);
        if (httpStatus == null) {
            httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
            status = 500;
        }

        String message = resolveUserMessage(httpStatus, errorPropertiesMap);

        Map<String, Object> body = Map.of(
                "status", status,
                "error", httpStatus.getReasonPhrase(),
                "message", message,
                "path", request.path(),
                "timestamp", LocalDateTime.now().toString()
        );

        return ServerResponse.status(httpStatus)
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(body);
    }

    private String resolveUserMessage(HttpStatus httpStatus, Map<String, Object> errorPropertiesMap) {
        if (httpStatus == HttpStatus.TOO_MANY_REQUESTS) {
            return "Rate limit exceeded! You have sent too many requests. Please try again later.";
        }
        if (httpStatus == HttpStatus.BAD_GATEWAY || httpStatus == HttpStatus.SERVICE_UNAVAILABLE) {
            return "Downstream service is temporarily unavailable. Please try again shortly.";
        }
        if (httpStatus == HttpStatus.GATEWAY_TIMEOUT) {
            return "Upstream service timed out while responding. Please try again.";
        }
        return String.valueOf(errorPropertiesMap.getOrDefault("message", "An unexpected gateway error occurred"));
    }
}
