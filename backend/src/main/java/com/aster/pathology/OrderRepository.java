package com.aster.pathology;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<LabOrder, Long> {
    List<LabOrder> findByOrderDateOrderByCreatedAtDescIdDesc(LocalDate date);
    List<LabOrder> findAllByOrderByCreatedAtDescIdDesc();
}
