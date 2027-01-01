package com.volan.garage.bm.paper.entity;

import java.time.LocalDate;

/**
 * A part of the price of a paper, which is paid on its own day.
 *
 * @param dueOn the last day to pay it
 */
public record PaymentDO(LocalDate dueOn, boolean paid) {}
