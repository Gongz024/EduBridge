package com.it342g02.edubridge.edubridge.config;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.core.Authentication;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.UserRepository;
import com.it342g02.edubridge.edubridge.security.JwtAuthenticationFilter;
import com.it342g02.edubridge.edubridge.security.JwtService;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService,
                                                   UserRepository userRepository) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/auth/login", "/api/auth/signup").permitAll()
                        // Reads stay open to every signed-in role; parents and students read class data too.
                        .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                        // Students submit homework and finish lessons; teachers grade.
                        .requestMatchers(HttpMethod.POST, "/api/homework-submissions").hasRole("STUDENT")
                        .requestMatchers(HttpMethod.PUT, "/api/homework-submissions/*").hasAnyRole("STUDENT", "TEACHER")
                        .requestMatchers(HttpMethod.POST, "/api/lesson-progress").hasAnyRole("STUDENT", "TEACHER")
                        .requestMatchers(HttpMethod.PUT, "/api/lesson-progress/*").hasAnyRole("STUDENT", "TEACHER")
                        // These services check the caller's role and ownership themselves and return a clear error.
                        .requestMatchers("/api/parent-students/**").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/users").authenticated()
                        // Parents join family missions; teachers review them.
                        .requestMatchers(HttpMethod.POST, "/api/mission-participations").hasAnyRole("PARENT", "TEACHER")
                        .requestMatchers(HttpMethod.PUT, "/api/mission-participations/*").hasAnyRole("PARENT", "TEACHER")
                        // Students ask to join a class; accepting and rejecting stay teacher-only.
                        .requestMatchers(HttpMethod.POST, "/api/enrollment-requests").hasRole("STUDENT")
                        // Anyone may notify (a parent tells the teacher) and mark their notifications read.
                        .requestMatchers(HttpMethod.POST, "/api/notifications").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/notifications/*").authenticated()
                        // Users edit only their own profile; teachers manage any account.
                        .requestMatchers(HttpMethod.PUT, "/api/users/{id}").access((authentication, context) ->
                                new AuthorizationDecision(isTeacherOrSelf(authentication.get(), context.getVariables().get("id"))))
                        // Every other write (classes, lessons, homework, grades, attendance, ...) is teacher-only.
                        .requestMatchers("/api/**").hasRole("TEACHER")
                        .anyRequest().authenticated())
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .addFilterBefore(new JwtAuthenticationFilter(jwtService, userRepository),
                        UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private static boolean isTeacherOrSelf(Authentication authentication, String id) {
        return authentication != null
                && authentication.getPrincipal() instanceof User user
                && (user.getRole() == Role.TEACHER || String.valueOf(user.getId()).equals(id));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }
}
