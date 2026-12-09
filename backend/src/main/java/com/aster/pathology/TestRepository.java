package com.aster.pathology;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestRepository extends JpaRepository<TestDefinition, Long> {
    List<TestDefinition> findByNameContainingIgnoreCaseOrderByNameAsc(String name);
    boolean existsByCode(String code);
}
