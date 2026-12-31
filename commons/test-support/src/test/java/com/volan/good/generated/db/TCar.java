package com.volan.good.generated.db;

import org.jooq.Record;
import org.jooq.impl.DSL;
import org.jooq.impl.TableImpl;

public class TCar extends TableImpl<Record> {

  public static final TCar TABLE = new TCar();

  TCar() {
    super(DSL.name("x"));
  }
}
