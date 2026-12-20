package lab;

import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class DemoApi {
    public static void main(String[] args) {
        SpringApplication.run(DemoApi.class, args);
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/health").permitAll()
                .requestMatchers("/api/hello").access((authentication, context) ->
                    new org.springframework.security.authorization.AuthorizationDecision(
                        authentication.get().getPrincipal() instanceof Jwt token
                        && token.getClaimAsMap("cnf") != null
                        && token.getClaimAsMap("cnf").get("jkt") instanceof String thumbprint
                        && !thumbprint.isBlank()))
                .anyRequest().denyAll())
            .oauth2ResourceServer(r -> r.jwt(Customizer.withDefaults()).dPoP(Customizer.withDefaults()))
            .build();
    }

    @GetMapping("/health")
    Map<String, String> health() {
        return Map.of("status", "up");
    }

    @GetMapping("/api/hello")
    Map<String, String> hello(@AuthenticationPrincipal Jwt token) {
        return Map.of("message", "DPoP proof accepted", "client", token.getClaimAsString("azp"));
    }
}
