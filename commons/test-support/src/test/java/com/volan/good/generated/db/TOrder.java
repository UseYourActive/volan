package com.volan.good.generated.db;

import org.jooq.Record;
import org.jooq.impl.DSL;
import org.jooq.impl.TableImpl;

public class TOrder extends TableImpl<Record> {

  public static final TOrder TABLE = new TOrder();

  TOrder() {
    super(DSL.name("x"));
  }
}
